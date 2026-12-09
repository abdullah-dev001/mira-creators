import { ChevronRight, Download, FileText } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import { formatDate } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import {
  useBrandInvoiceData,
  useBrandInvoices,
  useBrandInvoiceSummary,
  useDownloadInvoicePdf,
  type BrandInvoiceListRow,
} from "../api";
import { invoiceFileName, isOverdue, n, pkr } from "../format";
import { InvoiceView } from "./InvoiceView";
import { InvoiceBadge } from "./parts";

/** Brand → Invoices: own issued invoices (brand_invoices_page). Never payouts. */
export function BrandInvoicesPage() {
  const [status, setStatus] = useState("");
  const invoices = useBrandInvoices(status || null);
  const rows = flatRows(invoices.data);
  const columns: Column<BrandInvoiceListRow>[] = [
    {
      header: "Invoice",
      cell: (r) => (
        <Link
          to={`/app/brand/invoices/${r.id}`}
          className="flex min-h-11 flex-col justify-center sm:min-h-0"
        >
          <span className="font-semibold text-text hover:underline">{r.number}</span>
          <span className="text-xs text-muted">{r.project_title ?? "—"}</span>
        </Link>
      ),
    },
    { header: "Issued", cell: (r) => (r.issue_date ? formatDate(r.issue_date) : "—") },
    { header: "Due", cell: (r) => (r.due_date ? formatDate(r.due_date) : "—") },
    { header: "Total", cell: (r) => pkr(r.total), className: "text-right whitespace-nowrap" },
    { header: "Balance", cell: (r) => pkr(r.balance), className: "text-right whitespace-nowrap" },
    { header: "Status", cell: (r) => <InvoiceBadge status={r.status} overdue={isOverdue(r)} /> },
  ];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h2">Invoices</h1>
        <Select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="sm:w-44"
        >
          <option value="">All</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
          <option value="void">Void</option>
        </Select>
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Invoices"
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          isLoading={invoices.isPending}
          isError={invoices.isError}
          onRetry={() => invoices.refetch()}
          footer={<LoadMore {...invoices} />}
          empty={
            <EmptyState
              icon={FileText}
              title={status ? "No invoices match." : "No invoices yet."}
            />
          }
        />
      </Card>
    </>
  );
}

export function BrandInvoicePage() {
  const { id = "" } = useParams();
  const data = useBrandInvoiceData(id);
  const download = useDownloadInvoicePdf();
  const toast = useToast();
  if (data.isPending) {
    return (
      <div role="status" aria-label="Loading invoice" className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (data.isError || !data.data) {
    return (
      <Card variant="surface">
        <EmptyState
          icon={FileText}
          title={data.isError ? "Could not load this invoice." : "Invoice not found."}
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
  const i = data.data.invoice;
  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/app/brand/invoices" className="hover:text-text hover:underline">
          Invoices
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span className="truncate font-semibold text-text">{i.number}</span>
      </nav>
      <InvoiceView
        data={data.data}
        actions={
          i.has_pdf && (
            <Button
              variant="solid"
              fullWidth
              className="sm:w-auto"
              loading={download.isPending}
              onClick={() =>
                download.mutate(
                  { id: i.id, fileName: invoiceFileName(i.brand_name, i.number) },
                  { onError: () => toast("Could not download the PDF. Try again.", "danger") },
                )
              }
            >
              <Download aria-hidden="true" className="size-4" /> Download PDF
            </Button>
          )
        }
      />
    </div>
  );
}

/** Brand Home card: unpaid balance and how many are overdue. */
export function InvoicesHomeCard() {
  const summary = useBrandInvoiceSummary();
  return (
    <Card variant="surface" className="space-y-1">
      <h2 className="font-sans text-base font-bold tracking-body">Invoices</h2>
      {summary.isPending ? (
        <Skeleton className="h-14" />
      ) : summary.isError ? (
        <EmptyState
          title="Could not load invoices."
          action={
            <Button variant="outline" size="sm" onClick={() => summary.refetch()}>
              Try again
            </Button>
          }
        />
      ) : summary.data.unpaid_count === 0 ? (
        <EmptyState icon={FileText} title="No unpaid invoices." />
      ) : (
        <Link
          to="/app/brand/invoices"
          className="flex min-h-11 items-center justify-between gap-3 rounded-md py-2 hover:underline"
        >
          <span>
            <span className="block font-serif text-2xl">{pkr(summary.data.balance)}</span>
            <span
              className={`block text-xs ${n(summary.data.overdue_count) > 0 ? "text-danger" : "text-muted"}`}
            >
              {summary.data.unpaid_count} unpaid
              {n(summary.data.overdue_count) > 0 && ` · ${summary.data.overdue_count} overdue`}
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
        </Link>
      )}
    </Card>
  );
}
