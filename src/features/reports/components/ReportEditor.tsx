import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Eye, FileUp, Pencil, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import { useToast } from "@/components/ui/toast-context";
import { useCampaignCreators } from "@/features/campaigns/api";
import { calcAgencyFee, COUNTS_FOR_MONEY } from "@/features/campaigns/format";
import { useProjectInternal, type ProjectRow } from "@/features/projects/api";
import { useIdentityGuard } from "@/features/projects/components/IdentityGuard";
import {
  useBrandReportData,
  useDeleteMetric,
  useDeleteReport,
  usePublishReport,
  useReport,
  useReportMetrics,
  useUnpublishReport,
  useUpdateReport,
  type AdminMetric,
  type Report,
} from "../api";
import { CSV_COLUMNS, downloadText, templateCsv, toCsv } from "../csv";
import { fmtCount, fmtCpv, fmtMoney, fmtPct, fmtRoas, internalTotals, num } from "../format";
import { kpis, platformName } from "../kpis";
import { reportHeaderSchema, type ReportHeaderInput, type ReportHeaderValues } from "../schemas";
import { CsvImportDialog } from "./CsvImportDialog";
import { MetricDialog, type CreatorChoice } from "./MetricDialog";
import { ReportView } from "./ReportView";
import { ScreenshotsCard } from "./ScreenshotsCard";

const cardTitle = "font-sans text-base font-bold tracking-body";

export function ReportEditor({
  reportId,
  project,
  onClose,
}: {
  reportId: string;
  project: ProjectRow;
  onClose: () => void;
}) {
  const report = useReport(reportId);
  if (report.isPending) return <Skeleton className="h-64" />;
  if (report.isError) {
    return (
      <Card variant="surface">
        <EmptyState
          title="Could not load the report."
          action={
            <Button variant="outline" size="sm" onClick={() => report.refetch()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  }
  return <Editor key={report.data.id} report={report.data} project={project} onClose={onClose} />;
}

function Editor({
  report,
  project,
  onClose,
}: {
  report: Report;
  project: ProjectRow;
  onClose: () => void;
}) {
  const locked = report.status === "published";
  const creators = useCampaignCreators(project.id);
  const choices: CreatorChoice[] = useMemo(
    () =>
      (creators.data ?? [])
        .filter((c) => c.creators)
        .map((c) => ({ id: c.id, code: c.creators?.code ?? "" })),
    [creators.data],
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="quiet" size="sm" onClick={onClose}>
          ← All reports
        </Button>
        <Badge tone={locked ? "success" : "muted"}>{locked ? "Published" : "Draft"}</Badge>
        {locked && (
          <span className="text-xs text-muted">
            Unpublish to edit. The brand keeps seeing it until then.
          </span>
        )}
      </div>
      <HeaderCard report={report} project={project} locked={locked} />
      <MetricsCard report={report} creators={choices} locked={locked} />
      <ScreenshotsCard reportId={report.id} locked={locked} />
      <PublishBar report={report} onDeleted={onClose} />
    </div>
  );
}

function HeaderCard({
  report,
  project,
  locked,
}: {
  report: Report;
  project: ProjectRow;
  locked: boolean;
}) {
  const update = useUpdateReport(report.id);
  const creators = useCampaignCreators(project.id);
  const internal = useProjectInternal(project.id);
  const toast = useToast();
  const identity = useIdentityGuard(project.id);
  const highlights = Array.isArray(report.highlights) ? (report.highlights as string[]) : [];
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
    reset,
  } = useForm<ReportHeaderInput, unknown, ReportHeaderValues>({
    resolver: zodResolver(reportHeaderSchema),
    defaultValues: {
      title: report.title,
      period_start: report.period_start,
      period_end: report.period_end,
      summary: report.summary ?? "",
      highlights: highlights.join("\n"),
      billed_creator_fees: report.billed_creator_fees?.toString() ?? "",
      billed_mira_fee: report.billed_mira_fee?.toString() ?? "",
    },
  });

  // Prefill from what this project bills the brand: agreed creator fees + Mira fee on them.
  const fillFromProject = () => {
    const fees = (creators.data ?? [])
      .filter((c) => COUNTS_FOR_MONEY(c.status) && c.creator_fee !== null)
      .reduce((s, c) => s + Number(c.creator_fee), 0);
    const settings = internal.data;
    const mira = settings
      ? calcAgencyFee(fees, Number(settings.agency_fee_pct), Number(settings.agency_fee_min))
      : 0;
    setValue("billed_creator_fees", String(fees), { shouldDirty: true });
    setValue("billed_mira_fee", String(mira), { shouldDirty: true });
  };

  const onSubmit = handleSubmit((v) =>
    identity.guard([v.title, v.summary, ...v.highlights], () =>
      update.mutate(v, {
        onSuccess: () => {
          toast("Report saved", "success");
          reset(undefined, { keepValues: true });
        },
        onError: () => toast("Could not save. Try again.", "danger"),
      }),
    ),
  );

  return (
    <Card variant="surface">
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        {identity.dialog}
        <h2 className={cardTitle}>Report</h2>
        <fieldset disabled={locked} className="space-y-4">
          <Field label="Title" error={errors.title?.message}>
            {(c) => <Input {...c} maxLength={160} {...register("title")} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Period start" error={errors.period_start?.message}>
              {(c) => <Input {...c} type="date" {...register("period_start")} />}
            </Field>
            <Field label="Period end" error={errors.period_end?.message}>
              {(c) => <Input {...c} type="date" {...register("period_end")} />}
            </Field>
          </div>
          <Field label="Summary" error={errors.summary?.message}>
            {(c) => <Textarea {...c} rows={4} maxLength={4000} {...register("summary")} />}
          </Field>
          <Field
            label="Highlights"
            hint="One per line, up to 10 (e.g. best creator, next steps)."
            error={errors.highlights?.message}
          >
            {(c) => <Textarea {...c} rows={4} {...register("highlights")} />}
          </Field>
          <div className="space-y-3 rounded-md border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">Billed to the brand (as invoiced)</p>
              <Button
                variant="quiet"
                size="sm"
                onClick={fillFromProject}
                disabled={creators.isPending || internal.isPending}
              >
                Fill from project
              </Button>
            </div>
            <p className="text-xs text-muted">
              Brand CPV, cost per creator and ROAS use only these two amounts and each
              creator&apos;s agreed fee — never payouts or internal costs.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Creator fees (PKR)" error={errors.billed_creator_fees?.message}>
                {(c) => <Input {...c} inputMode="decimal" {...register("billed_creator_fees")} />}
              </Field>
              <Field label="Mira fee (PKR)" error={errors.billed_mira_fee?.message}>
                {(c) => <Input {...c} inputMode="decimal" {...register("billed_mira_fee")} />}
              </Field>
            </div>
          </div>
        </fieldset>
        {!locked && (
          <Button
            type="submit"
            variant="solid"
            fullWidth
            className="sm:w-auto"
            disabled={!isDirty}
            loading={update.isPending}
          >
            Save report
          </Button>
        )}
      </form>
    </Card>
  );
}

function MetricsCard({
  report,
  creators,
  locked,
}: {
  report: Report;
  creators: CreatorChoice[];
  locked: boolean;
}) {
  const metrics = useReportMetrics(report.id);
  const brandData = useBrandReportData(report.id);
  const remove = useDeleteMetric(report.id);
  const toast = useToast();
  const [editing, setEditing] = useState<AdminMetric | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const codeOf = useMemo(() => new Map(creators.map((c) => [c.id, c.code])), [creators]);
  const codes = useMemo(
    () => new Map(creators.map((c) => [c.code.toUpperCase(), c.id])),
    [creators],
  );
  const rows = metrics.data ?? [];
  const internal = internalTotals(rows);
  const labelOf = (m: AdminMetric) =>
    (m.campaign_creator_id && codeOf.get(m.campaign_creator_id)) || m.label || "—";

  const exportCsv = () =>
    downloadText(
      `report-${report.period_end.slice(0, 7)}.csv`,
      toCsv(
        CSV_COLUMNS,
        rows.map((m) =>
          CSV_COLUMNS.map((c) =>
            c === "creator_code"
              ? (m.campaign_creator_id && codeOf.get(m.campaign_creator_id)) || ""
              : m[c as keyof AdminMetric],
          ),
        ),
      ),
    );

  const columns: Column<AdminMetric>[] = [
    {
      header: "Creator / post",
      cell: (m) => <span className="font-semibold text-text">{labelOf(m)}</span>,
    },
    { header: "Platform", cell: (m) => platformName(m.platform) },
    { header: "Views", cell: (m) => fmtCount(m.views), className: "text-right" },
    { header: "Reach", cell: (m) => fmtCount(m.reach), className: "text-right" },
    { header: "ER", cell: (m) => fmtPct(num(m.engagement_rate)), className: "text-right" },
    { header: "Orders", cell: (m) => fmtCount(m.promo_orders), className: "text-right" },
    {
      header: "Revenue",
      cell: (m) => fmtMoney(num(m.promo_revenue)),
      className: "text-right whitespace-nowrap",
    },
    {
      header: "Billed fee",
      cell: (m) => fmtMoney(num(m.billed_fee)),
      className: "text-right whitespace-nowrap",
    },
    { header: "Billed CPV", cell: (m) => fmtCpv(num(m.billed_cpv)), className: "text-right" },
    {
      header: "Internal cost · Mira",
      cell: (m) => fmtMoney(num(m.internal_cost)),
      className: "text-right whitespace-nowrap text-muted",
    },
    {
      header: "Internal CPV · Mira",
      cell: (m) => fmtCpv(num(m.internal_cpv)),
      className: "text-right text-muted",
    },
    ...(locked
      ? []
      : [
          {
            header: "Actions",
            cell: (m: AdminMetric) => (
              <div className="flex justify-end gap-1">
                <Button
                  variant="quiet"
                  size="sm"
                  aria-label={`Edit ${labelOf(m)}`}
                  onClick={() => {
                    setEditing(m);
                    setFormOpen(true);
                  }}
                >
                  <Pencil aria-hidden="true" className="size-4" />
                </Button>
                <Button
                  variant="quiet"
                  size="sm"
                  aria-label={`Delete ${labelOf(m)}`}
                  onClick={() =>
                    m.id &&
                    remove.mutate(m.id, {
                      onError: () => toast("Could not delete the row.", "danger"),
                    })
                  }
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </div>
            ),
          },
        ]),
  ];

  const brand = brandData.data?.report;
  return (
    <Card variant="surface" className="space-y-4 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={cardTitle}>Results ({rows.length})</h2>
        <div className="flex flex-wrap gap-2">
          {!locked && (
            <>
              <Button
                variant="solid"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus aria-hidden="true" className="size-4" /> Add row
              </Button>
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                <FileUp aria-hidden="true" className="size-4" /> Import CSV
              </Button>
              <Button
                variant="quiet"
                size="sm"
                onClick={() => downloadText("mira-report-template.csv", templateCsv())}
              >
                Template
              </Button>
            </>
          )}
          <Button variant="quiet" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
            <Download aria-hidden="true" className="size-4" /> Export
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-bold text-muted">Brand sees (billed amounts)</p>
          <div className="grid grid-cols-2 gap-2">
            {brand ? (
              kpis(brand)
                .filter((k) =>
                  ["Cost per view", "ROAS", "Cost per creator", "Total views"].includes(k.label),
                )
                .map((k) => <StatCard key={k.label} label={k.label} value={k.value} />)
            ) : (
              <Skeleton className="col-span-2 h-24" />
            )}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-bold text-muted">
            Mira only (internal costs) — never shown to the brand
          </p>
          <div className="grid grid-cols-2 gap-2">
            <StatCard label="Internal cost" value={fmtMoney(internal.cost)} />
            <StatCard label="Internal CPV" value={fmtCpv(internal.cpv)} />
            <StatCard label="Internal ROAS" value={fmtRoas(internal.roas)} />
            <StatCard
              label="Billed − internal"
              value={fmtMoney(
                brand?.billed_total != null ? num(brand.billed_total)! - internal.cost : null,
              )}
            />
          </div>
        </div>
      </div>

      <div className="-mx-5 border-t border-border">
        <ResponsiveList
          label="Report rows"
          rows={rows}
          columns={columns}
          rowKey={(m) => m.id ?? ""}
          isLoading={metrics.isPending}
          isError={metrics.isError}
          onRetry={() => metrics.refetch()}
          empty={<EmptyState title="No rows yet. Add them by hand or import a CSV." />}
        />
      </div>

      <MetricDialog
        reportId={report.id}
        projectId={report.project_id}
        row={editing}
        creators={creators}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
      <CsvImportDialog
        reportId={report.id}
        codes={codes}
        open={importOpen}
        onOpenChange={setImportOpen}
      />
    </Card>
  );
}

function PublishBar({ report, onDeleted }: { report: Report; onDeleted: () => void }) {
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const data = useBrandReportData(report.id, preview);
  const publish = usePublishReport(report);
  const unpublish = useUnpublishReport(report.id);
  const remove = useDeleteReport();
  const toast = useToast();
  const locked = report.status === "published";

  return (
    <Card variant="surface" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Dialog
        title="Preview — what the brand sees"
        variant="drawer"
        open={preview}
        onOpenChange={setPreview}
        trigger={
          <Button variant="outline" fullWidth className="sm:w-auto">
            <Eye aria-hidden="true" className="size-4" /> Preview
          </Button>
        }
      >
        {data.isPending ? (
          <Skeleton className="h-64" />
        ) : data.isError || !data.data ? (
          <EmptyState title="Could not load the preview." />
        ) : (
          <ReportView data={data.data} />
        )}
      </Dialog>
      {locked ? (
        <ConfirmButton
          trigger={
            <Button variant="outline" fullWidth className="sm:w-auto">
              <Undo2 aria-hidden="true" className="size-4" /> Unpublish
            </Button>
          }
          title="Unpublish this report?"
          description="It goes back to draft and the brand no longer sees it."
          confirmLabel="Unpublish"
          errorText="Could not unpublish. Try again."
          onConfirm={() =>
            unpublish
              .mutateAsync(undefined)
              .then(() => toast("Back to draft. The brand no longer sees it.", "success"))
          }
        />
      ) : (
        <>
          <Dialog
            title="Publish this report?"
            description="A PDF is made from exactly what the brand will see and stored. The brand can then open and download it."
            open={confirm}
            onOpenChange={setConfirm}
            trigger={
              <Button variant="solid" fullWidth className="sm:w-auto">
                <Send aria-hidden="true" className="size-4" /> Publish
              </Button>
            }
          >
            <div className="flex gap-3">
              <Button variant="outline" fullWidth onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="solid"
                fullWidth
                loading={publish.isPending}
                onClick={() =>
                  publish.mutate(undefined, {
                    onSuccess: () => {
                      toast("Report published", "success");
                      setConfirm(false);
                    },
                    onError: () => toast("Could not publish. Nothing changed.", "danger"),
                  })
                }
              >
                Publish
              </Button>
            </div>
          </Dialog>
          <ConfirmButton
            trigger={
              <Button variant="danger" fullWidth className="sm:ml-auto sm:w-auto">
                <Trash2 aria-hidden="true" className="size-4" /> Delete draft
              </Button>
            }
            title="Delete this draft report?"
            description="The draft, its rows and screenshots are deleted for good."
            confirmLabel="Delete draft"
            errorText="Could not delete. Try again."
            onConfirm={() =>
              remove.mutateAsync(report).then(() => {
                toast("Draft deleted", "success");
                onDeleted();
              })
            }
          />
        </>
      )}
    </Card>
  );
}
