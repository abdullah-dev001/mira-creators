import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import { Detail, PlainText } from "@/features/leads/components/parts";
import { formatDate, formatPKR } from "@/lib/format";
import {
  PROJECT_STATUSES,
  useOwnerName,
  useProjectInternal,
  useUpdateProject,
  type ProjectInternal,
  type ProjectRow,
  type ProjectStatus,
} from "../api";
import { briefEntries } from "../briefs";
import {
  projectInternalSchema,
  type ProjectInternalInput,
  type ProjectInternalValues,
} from "../schemas";

export function OverviewTab({ project }: { project: ProjectRow }) {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <BriefCard project={project} />
      <div className="space-y-4">
        <SettingsCard project={project} />
        <InternalCard projectId={project.id} />
      </div>
    </div>
  );
}

export function BriefCard({ project }: { project: Pick<ProjectRow, "service_key" | "brief"> }) {
  const entries = briefEntries(project.service_key, project.brief);
  return (
    <Card variant="surface" className="space-y-2">
      <h2 className="font-sans text-base font-bold tracking-body">Brief</h2>
      {entries.length === 0 ? (
        <EmptyState icon={FileText} title="No brief details yet." />
      ) : (
        <dl className="divide-y divide-border">
          {entries.map(({ field, value }) =>
            field.type === "textarea" || value.length > 80 ? (
              <div key={field.name} className="space-y-1.5 py-2">
                <dt className="text-sm text-muted">{field.label}</dt>
                <dd>
                  <PlainText>{value}</PlainText>
                </dd>
              </div>
            ) : (
              <Detail key={field.name} label={field.label}>
                {field.type === "date" ? formatDate(value) : value}
              </Detail>
            ),
          )}
        </dl>
      )}
    </Card>
  );
}

function SettingsCard({ project }: { project: ProjectRow }) {
  const update = useUpdateProject(project.id);
  const owner = useOwnerName(project.owner_id);
  const toast = useToast();
  const save = (patch: Parameters<typeof update.mutate>[0], done: string) =>
    update.mutate(patch, {
      onSuccess: () => toast(done, "success"),
      onError: () => toast("Could not save. Try again.", "danger"),
    });
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">Project</h2>
      <Field label="Status">
        {(c) => (
          <Select
            {...c}
            value={project.status}
            disabled={update.isPending}
            onChange={(e) =>
              save({ status: e.target.value as ProjectStatus }, "Status updated")
            }
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Switch
        label="Visible to brand"
        checked={project.visible_to_brand}
        disabled={update.isPending}
        onCheckedChange={(v) =>
          save({ visible_to_brand: v }, v ? "Brand can see this project" : "Hidden from brand")
        }
      />
      <dl>
        <Detail label="Owner">{owner.data ?? (project.owner_id ? "…" : "—")}</Detail>
        <Detail label="Start">{project.start_date ? formatDate(project.start_date) : "—"}</Detail>
        <Detail label="Due">{project.due_date ? formatDate(project.due_date) : "—"}</Detail>
        <Detail label="Channel"># {project.slug}</Detail>
      </dl>
    </Card>
  );
}

function InternalCard({ projectId }: { projectId: string }) {
  const internal = useProjectInternal(projectId);
  return (
    <Card variant="surface" className="space-y-3">
      <div>
        <h2 className="font-sans text-base font-bold tracking-body">Mira only</h2>
        <p className="text-[13px] text-muted">Brands never see these fields.</p>
      </div>
      {internal.isPending ? (
        <Skeleton className="h-40" />
      ) : internal.isError || !internal.data ? (
        <EmptyState
          title="Could not load internal fields."
          action={
            <Button variant="outline" size="sm" onClick={() => internal.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <InternalForm projectId={projectId} initial={internal.data} />
      )}
    </Card>
  );
}

function InternalForm({ projectId, initial }: { projectId: string; initial: ProjectInternal }) {
  const update = useUpdateProject(projectId);
  const toast = useToast();
  const toText = (n: number | null) => (n === null ? "" : String(n));
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProjectInternalInput, unknown, ProjectInternalValues>({
    resolver: zodResolver(projectInternalSchema),
    defaultValues: {
      budget_creator_fees: toText(initial.budget_creator_fees),
      agency_fee_pct: toText(initial.agency_fee_pct),
      agency_fee_min: toText(initial.agency_fee_min),
      internal_notes: initial.internal_notes ?? "",
    },
  });
  const onSubmit = handleSubmit((v) =>
    update.mutate(v, {
      onSuccess: () => {
        reset({
          budget_creator_fees: toText(v.budget_creator_fees),
          agency_fee_pct: String(v.agency_fee_pct),
          agency_fee_min: toText(v.agency_fee_min),
          internal_notes: v.internal_notes ?? "",
        });
        toast("Saved", "success");
      },
      onError: () => toast("Could not save. Try again.", "danger"),
    }),
  );
  return (
    <form noValidate onSubmit={onSubmit} className="space-y-3">
      <Field
        label="Creator fee budget (PKR)"
        hint={
          initial.budget_creator_fees !== null ? formatPKR(initial.budget_creator_fees) : undefined
        }
        error={errors.budget_creator_fees?.message}
      >
        {(c) => <Input {...c} inputMode="numeric" {...register("budget_creator_fees")} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Agency fee %" error={errors.agency_fee_pct?.message}>
          {(c) => <Input {...c} inputMode="decimal" {...register("agency_fee_pct")} />}
        </Field>
        <Field label="Minimum fee (PKR)" error={errors.agency_fee_min?.message}>
          {(c) => <Input {...c} inputMode="numeric" {...register("agency_fee_min")} />}
        </Field>
      </div>
      <Field label="Internal notes" error={errors.internal_notes?.message}>
        {(c) => <Textarea {...c} rows={4} maxLength={8000} {...register("internal_notes")} />}
      </Field>
      <Button type="submit" variant="solid" fullWidth loading={update.isPending} disabled={!isDirty}>
        Save
      </Button>
    </form>
  );
}
