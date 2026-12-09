import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useIdentityGuard } from "@/features/projects/components/IdentityGuard";
import { useToast } from "@/components/ui/toast-context";
import { useSaveMetric, type AdminMetric } from "../api";
import { COUNT_COLUMNS, CSV_PLATFORMS, MONEY_COLUMNS, type MetricValues } from "../csv";
import { platformName } from "../kpis";
import { metricFormSchema } from "../schemas";

type Form = Record<string, string>;
export type CreatorChoice = { id: string; code: string };

const COUNT_LABELS: Record<(typeof COUNT_COLUMNS)[number], string> = {
  views: "Views",
  reach: "Reach",
  impressions: "Impressions",
  likes: "Likes",
  comments: "Comments",
  shares: "Shares",
  saves: "Saves",
  link_clicks: "Link clicks",
  profile_visits: "Profile visits",
  promo_orders: "Promo orders",
};

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

/** Add or edit one row. Creators come from this project's campaign creators (bounded list). */
export function MetricDialog({
  reportId,
  projectId,
  row,
  creators,
  open,
  onOpenChange,
}: {
  reportId: string;
  projectId: string;
  row: AdminMetric | null;
  creators: CreatorChoice[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog
      title={row ? "Edit row" : "Add row"}
      variant="drawer"
      open={open}
      onOpenChange={onOpenChange}
    >
      {open && (
        <MetricForm
          key={row?.id ?? "new"}
          reportId={reportId}
          projectId={projectId}
          row={row}
          creators={creators}
          onDone={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  );
}

function MetricForm({
  reportId,
  projectId,
  row,
  creators,
  onDone,
}: {
  reportId: string;
  projectId: string;
  row: AdminMetric | null;
  creators: CreatorChoice[];
  onDone: () => void;
}) {
  const save = useSaveMetric(reportId);
  const toast = useToast();
  const identity = useIdentityGuard(projectId);
  const defaults: Form = {
    campaign_creator_id: str(row?.campaign_creator_id),
    label: str(row?.label),
    platform: str(row?.platform),
    notes: str(row?.notes),
    ...Object.fromEntries(
      [...COUNT_COLUMNS, ...MONEY_COLUMNS].map((c) => [c, str(row?.[c as keyof AdminMetric])]),
    ),
  };
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Form>({ resolver: zodResolver(metricFormSchema) as never, defaultValues: defaults });
  const err = (k: string) => errors[k]?.message as string | undefined;

  const onSubmit = handleSubmit((values) =>
    identity.guard([values.label as string | undefined], () =>
      save.mutate(
      { id: row?.id ?? undefined, values: values as unknown as MetricValues },
      {
        onSuccess: () => {
          toast(row ? "Row saved" : "Row added", "success");
          onDone();
        },
        onError: () => toast("Could not save the row. Try again.", "danger"),
      },
      ),
    ),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      {identity.dialog}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Creator" hint="Brands see the code, never a name.">
          {(c) => (
            <Select {...c} {...register("campaign_creator_id")}>
              <option value="">No creator (post / page row)</option>
              {creators.map((cr) => (
                <option key={cr.id} value={cr.id}>
                  {cr.code}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Label" hint="Used when there is no creator." error={err("label")}>
          {(c) => (
            <Input {...c} maxLength={120} placeholder="Eid teaser post" {...register("label")} />
          )}
        </Field>
        <Field label="Platform">
          {(c) => (
            <Select {...c} {...register("platform")}>
              <option value="">—</option>
              {CSV_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {platformName(p)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {COUNT_COLUMNS.map((k) => (
          <Field key={k} label={COUNT_LABELS[k]} error={err(k)}>
            {(c) => <Input {...c} inputMode="numeric" {...register(k)} />}
          </Field>
        ))}
        <Field label="Promo revenue (PKR)" error={err("promo_revenue")}>
          {(c) => <Input {...c} inputMode="decimal" {...register("promo_revenue")} />}
        </Field>
      </div>
      <div className="space-y-3 rounded-md border border-dashed border-border p-3">
        <p className="text-xs font-bold text-muted">Mira only — never shown to the brand</p>
        <Field
          label="Internal cost (PKR)"
          hint="What this row really cost Mira (payout, boosting). Brand costs use billed fees."
          error={err("internal_cost")}
        >
          {(c) => <Input {...c} inputMode="decimal" {...register("internal_cost")} />}
        </Field>
        <Field label="Notes" error={err("notes")}>
          {(c) => <Textarea {...c} rows={2} maxLength={1000} {...register("notes")} />}
        </Field>
      </div>
      <Button type="submit" variant="solid" fullWidth loading={save.isPending}>
        Save row
      </Button>
    </form>
  );
}
