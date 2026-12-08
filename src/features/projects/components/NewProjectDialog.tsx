import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { useBrands } from "@/features/brands/api";
import type { ServiceKey } from "@/features/services/api";
import { useCreateProject } from "../api";
import { BRIEF_FIELDS, parseBrief, type BriefDraft } from "../briefs";
import { serviceName } from "../format";
import { projectBasicsSchema, type ProjectBasicsInput, type ProjectBasicsValues } from "../schemas";
import { BriefFields } from "./BriefFields";

const STEPS = ["Brand", "Service", "Details", "Brief"] as const;
const STEP_FIELDS: (keyof ProjectBasicsInput)[][] = [
  ["brand_id"],
  ["service_key"],
  ["title", "start_date", "due_date"],
];

type Props = { services: ServiceKey[]; label: string };

/** Wizard: brand → service → title/dates → service-specific brief. */
export function NewProjectDialog({ services, label }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title={label}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" fullWidth className="sm:w-auto">
          <Plus aria-hidden="true" className="size-4" />
          {label}
        </Button>
      }
    >
      {open && <Wizard services={services} onDone={() => setOpen(false)} />}
    </Dialog>
  );
}

function Wizard({ services, onDone }: { services: ServiceKey[]; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [brief, setBrief] = useState<BriefDraft>({});
  const [briefErrors, setBriefErrors] = useState<Record<string, string>>({});
  const brands = useBrands({ status: "all", search: "" });
  const create = useCreateProject();
  const toast = useToast();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    trigger,
    control,
    formState: { errors },
  } = useForm<ProjectBasicsInput, unknown, ProjectBasicsValues>({
    resolver: zodResolver(projectBasicsSchema),
    defaultValues: {
      brand_id: "",
      service_key: services.length === 1 ? services[0] : undefined,
      title: "",
      start_date: "",
      due_date: "",
    },
  });
  const service = useWatch({ control, name: "service_key" }) as ServiceKey | undefined;
  const activeBrands = (brands.data ?? []).filter((b) => b.status !== "ended");

  async function next() {
    if (await trigger(STEP_FIELDS[step])) setStep((s) => s + 1);
  }

  const onSubmit = handleSubmit((basics) => {
    const parsed = parseBrief(basics.service_key, brief);
    if (!parsed.ok) {
      setBriefErrors(parsed.errors);
      return;
    }
    setBriefErrors({});
    const budget = parsed.brief.creator_budget;
    create.mutate(
      {
        ...basics,
        brief: parsed.brief as never,
        budget_creator_fees: typeof budget === "number" ? budget : null,
      },
      {
        onSuccess: (id) => {
          toast("Project created", "success");
          onDone();
          navigate(`/app/admin/projects/${id}`);
        },
        onError: () => toast("Could not create the project. Try again.", "danger"),
      },
    );
  });

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-5">
      <ol aria-label="Steps" className="flex gap-1.5 text-xs font-bold">
        {STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === step ? "step" : undefined}
            className={
              i === step
                ? "flex-1 rounded-full bg-chip px-2 py-1 text-center text-chip-fg"
                : "flex-1 rounded-full bg-inset px-2 py-1 text-center text-muted"
            }
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <Field label="Brand" error={errors.brand_id?.message}>
          {(c) => (
            <Select {...c} {...register("brand_id")} disabled={brands.isPending}>
              <option value="">{brands.isPending ? "Loading brands…" : "Choose a brand"}</option>
              {activeBrands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {step === 1 && (
        <Field label="Service" error={errors.service_key?.message}>
          {(c) => (
            <Select {...c} {...register("service_key")}>
              <option value="">Choose a service</option>
              {services.map((s) => (
                <option key={s} value={s}>
                  {serviceName(s)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <Field label="Title" error={errors.title?.message}>
            {(c) => (
              <Input {...c} {...register("title")} maxLength={160} placeholder="Summer Lawn Launch" />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" error={errors.start_date?.message}>
              {(c) => <Input {...c} type="date" {...register("start_date")} />}
            </Field>
            <Field label="Due date" error={errors.due_date?.message}>
              {(c) => <Input {...c} type="date" {...register("due_date")} />}
            </Field>
          </div>
        </div>
      )}

      {step === 3 && service && (
        <BriefFields
          fields={BRIEF_FIELDS[service]}
          value={brief}
          errors={briefErrors}
          onChange={setBrief}
        />
      )}

      <div className="flex gap-3">
        {step > 0 && (
          <Button variant="outline" fullWidth onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
        )}
        {step < STEPS.length - 1 ? (
          <Button variant="solid" fullWidth onClick={next}>
            Next
          </Button>
        ) : (
          <Button type="submit" variant="solid" fullWidth loading={create.isPending}>
            Create project
          </Button>
        )}
      </div>
    </form>
  );
}
