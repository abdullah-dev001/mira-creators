import { zodResolver } from "@hookform/resolvers/zod";
import { ChartNoAxesColumn, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { LoadMore } from "@/components/ui/LoadMore";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { useToast } from "@/components/ui/toast-context";
import type { ProjectRow } from "@/features/projects/api";
import { flatRows } from "@/lib/pagination";
import { useAdminReports, useCreateReport, type ReportListRow } from "../api";
import { fmtPeriod } from "../format";
import { newReportSchema, type NewReportInput } from "../schemas";
import { ReportEditor } from "./ReportEditor";

/** Admin → project → Reports: list, create, and edit one report (?report=id keeps it in the URL). */
export function ReportsTab({ project }: { project: ProjectRow }) {
  const [params, setParams] = useSearchParams();
  const selected = params.get("report");
  const open = (id: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        next.set("tab", "reports");
        if (id) next.set("report", id);
        else next.delete("report");
        return next;
      },
      { replace: true },
    );

  if (selected) {
    return <ReportEditor reportId={selected} project={project} onClose={() => open(null)} />;
  }
  return <ReportList projectId={project.id} onOpen={open} />;
}

function ReportList({ projectId, onOpen }: { projectId: string; onOpen: (id: string) => void }) {
  const reports = useAdminReports(projectId);
  const rows = flatRows(reports.data);
  const columns: Column<ReportListRow>[] = [
    {
      header: "Report",
      cell: (r) => (
        <button
          type="button"
          onClick={() => onOpen(r.id)}
          className="min-h-11 cursor-pointer text-left font-semibold text-text hover:underline sm:min-h-0"
        >
          {r.title}
        </button>
      ),
    },
    { header: "Period", cell: (r) => fmtPeriod(r.period_start, r.period_end) },
    {
      header: "Status",
      cell: (r) => (
        <Badge tone={r.status === "published" ? "success" : "muted"}>
          {r.status === "published" ? "Published" : "Draft"}
        </Badge>
      ),
    },
    {
      header: "Published",
      cell: (r) => (r.published_at ? <DateText value={r.published_at} /> : "—"),
    },
  ];
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <NewReportDialog projectId={projectId} onCreated={onOpen} />
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Reports"
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          isLoading={reports.isPending}
          isError={reports.isError}
          onRetry={() => reports.refetch()}
          footer={<LoadMore {...reports} />}
          empty={<EmptyState icon={ChartNoAxesColumn} title="No reports for this project yet." />}
        />
      </Card>
    </div>
  );
}

function NewReportDialog({
  projectId,
  onCreated,
}: {
  projectId: string;
  onCreated: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const create = useCreateReport(projectId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<NewReportInput>({
    resolver: zodResolver(newReportSchema),
    defaultValues: { title: "", period_start: "", period_end: "" },
  });
  const onSubmit = handleSubmit((v) =>
    create.mutate(v, {
      onSuccess: (id) => {
        toast("Report created", "success");
        reset();
        setOpen(false);
        onCreated(id);
      },
      onError: () => toast("Could not create the report. Try again.", "danger"),
    }),
  );
  return (
    <Dialog
      title="New report"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" fullWidth className="sm:w-auto">
          <Plus aria-hidden="true" className="size-4" /> New report
        </Button>
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <Field label="Title" error={errors.title?.message}>
          {(c) => (
            <Input
              {...c}
              maxLength={160}
              placeholder="Eid campaign results"
              {...register("title")}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Period start" error={errors.period_start?.message}>
            {(c) => <Input {...c} type="date" {...register("period_start")} />}
          </Field>
          <Field label="Period end" error={errors.period_end?.message}>
            {(c) => <Input {...c} type="date" {...register("period_end")} />}
          </Field>
        </div>
        <Button type="submit" variant="solid" fullWidth loading={create.isPending}>
          Create report
        </Button>
      </form>
    </Dialog>
  );
}

/** Admin → Reports (menu): every report, newest first, linking to its project tab. */
export function AdminReportsPage() {
  const reports = useAdminReports(null);
  const rows = flatRows(reports.data);
  const columns: Column<ReportListRow>[] = [
    {
      header: "Report",
      cell: (r) => (
        <Link
          to={`/app/admin/projects/${r.project_id}?tab=reports&report=${r.id}`}
          className="flex min-h-11 flex-col justify-center sm:min-h-0"
        >
          <span className="font-semibold text-text hover:underline">{r.title}</span>
          <span className="text-xs text-muted">
            {[r.projects?.brands?.name, r.projects?.title].filter(Boolean).join(" · ")}
          </span>
        </Link>
      ),
    },
    { header: "Period", cell: (r) => fmtPeriod(r.period_start, r.period_end) },
    {
      header: "Status",
      cell: (r) => (
        <Badge tone={r.status === "published" ? "success" : "muted"}>
          {r.status === "published" ? "Published" : "Draft"}
        </Badge>
      ),
    },
  ];
  return (
    <>
      <h1 className="mb-1 text-h2">Reports</h1>
      <p className="mb-4 text-sm text-muted">Create reports from a project’s Reports tab.</p>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Reports"
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          isLoading={reports.isPending}
          isError={reports.isError}
          onRetry={() => reports.refetch()}
          footer={<LoadMore {...reports} />}
          empty={<EmptyState icon={ChartNoAxesColumn} title="No reports yet." />}
        />
      </Card>
    </>
  );
}
