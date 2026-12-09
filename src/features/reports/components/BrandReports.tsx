import { ChartNoAxesColumn, ChevronRight, Download } from "lucide-react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import { flatRows } from "@/lib/pagination";
import {
  useBrandReportData,
  useBrandReports,
  useDownloadReportPdf,
  type BrandReportListRow,
} from "../api";
import { fmtPeriod, pdfFileName } from "../format";
import { ReportView } from "./ReportView";

/** Brand → Reports: published reports of the brand's own projects (brand_reports_page). */
export function BrandReportsPage() {
  const reports = useBrandReports();
  const rows = flatRows(reports.data);
  const columns: Column<BrandReportListRow>[] = [
    {
      header: "Report",
      cell: (r) => (
        <Link
          to={`/app/brand/reports/${r.id}`}
          className="flex min-h-11 flex-col justify-center sm:min-h-0"
        >
          <span className="font-semibold text-text hover:underline">{r.title}</span>
          <span className="text-xs text-muted">{r.project_title}</span>
        </Link>
      ),
    },
    { header: "Period", cell: (r) => fmtPeriod(r.period_start, r.period_end) },
    { header: "Published", cell: (r) => <DateText value={r.published_at} /> },
  ];
  return (
    <>
      <h1 className="mb-4 text-h2">Reports</h1>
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
          empty={
            <EmptyState
              icon={ChartNoAxesColumn}
              title="No reports yet. They show here once a campaign is live."
            />
          }
        />
      </Card>
    </>
  );
}

export function BrandReportPage() {
  const { id = "" } = useParams();
  const data = useBrandReportData(id);
  const download = useDownloadReportPdf();
  const toast = useToast();

  if (data.isPending) {
    return (
      <div role="status" aria-label="Loading report" className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (data.isError || !data.data) {
    return (
      <Card variant="surface">
        <EmptyState
          icon={ChartNoAxesColumn}
          title={data.isError ? "Could not load this report." : "Report not found."}
          action={
            data.isError ? (
              <Button variant="outline" size="sm" onClick={() => data.refetch()}>
                Try again
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }
  const { report } = data.data;
  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/app/brand/reports" className="hover:text-text hover:underline">
          Reports
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span className="truncate font-semibold text-text">{report.title}</span>
      </nav>
      <ReportView
        data={data.data}
        actions={
          report.has_pdf && (
            <Button
              variant="solid"
              fullWidth
              className="sm:w-auto"
              loading={download.isPending}
              onClick={() =>
                download.mutate(
                  {
                    id: report.id,
                    fileName: pdfFileName(report.brand_name, report.title, report.period_end),
                  },
                  { onError: () => toast("Could not download the PDF. Try again.", "danger") },
                )
              }
            >
              <Download aria-hidden="true" className="size-4" />
              Download PDF
            </Button>
          )
        }
      />
    </div>
  );
}

/** Brand Home card: the newest published report. */
export function LatestReportCard({ className }: { className?: string }) {
  const reports = useBrandReports(null, 1);
  const latest = reports.data?.pages[0]?.rows[0];
  return (
    <Card variant="surface" className={className ?? "space-y-1"}>
      <h2 className="font-sans text-base font-bold tracking-body">Latest report</h2>
      {reports.isPending ? (
        <Skeleton className="h-14" />
      ) : reports.isError ? (
        <EmptyState
          title="Could not load reports."
          action={
            <Button variant="outline" size="sm" onClick={() => reports.refetch()}>
              Try again
            </Button>
          }
        />
      ) : latest ? (
        <Link
          to={`/app/brand/reports/${latest.id}`}
          className="flex min-h-11 items-center justify-between gap-3 rounded-md py-2 hover:underline"
        >
          <span className="min-w-0">
            <span className="block truncate font-semibold">{latest.title}</span>
            <span className="block text-xs text-muted">
              {fmtPeriod(latest.period_start, latest.period_end)}
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
        </Link>
      ) : (
        <EmptyState icon={ChartNoAxesColumn} title="Your first report will show here." />
      )}
    </Card>
  );
}
