import { FileText, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, FieldError } from "@/components/ui/Field";
import { LoadMore } from "@/components/ui/LoadMore";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { BrandPicker } from "@/features/brands/components/BrandPicker";
import { useProjects } from "@/features/projects/api";
import { formatDate } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import {
  useAdminInvoices,
  useCreateInvoice,
  type InvoiceFilters,
  type InvoiceListRow,
} from "../api";
import { isOverdue, n, pkr } from "../format";
import { InvoiceEditor } from "./InvoiceEditor";
import { InvoiceBadge } from "./parts";

/** Admin invoices list. With `projectId` it is the project's Money tab list (brand fixed). */
export function InvoicesPanel({ projectId, brandId }: { projectId?: string; brandId?: string }) {
  const [status, setStatus] = useState<InvoiceFilters["status"]>("all");
  const [brand, setBrand] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const invoices = useAdminInvoices({
    status,
    brandId: brandId ?? brand,
    projectId: projectId ?? "",
  });
  const rows = flatRows(invoices.data);
  const columns: Column<InvoiceListRow>[] = [
    {
      header: "Invoice",
      cell: (r) => (
        <button
          type="button"
          onClick={() => setOpenId(r.id)}
          className="flex min-h-11 cursor-pointer flex-col justify-center text-left sm:min-h-0"
        >
          <span className="font-semibold text-text hover:underline">{r.number ?? "Draft"}</span>
          <span className="text-xs text-muted">
            {[r.brands?.name, r.projects?.title].filter(Boolean).join(" · ")}
          </span>
        </button>
      ),
    },
    { header: "Due", cell: (r) => (r.due_date ? formatDate(r.due_date) : "—") },
    { header: "Total", cell: (r) => pkr(r.total), className: "text-right whitespace-nowrap" },
    {
      header: "Balance",
      cell: (r) =>
        pkr(r.status === "void" || r.status === "draft" ? 0 : n(r.total) - n(r.amount_paid)),
      className: "text-right whitespace-nowrap",
    },
    { header: "Status", cell: (r) => <InvoiceBadge status={r.status} overdue={isOverdue(r)} /> },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as InvoiceFilters["status"])}
          className="sm:w-44"
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="unpaid">Unpaid</option>
          <option value="overdue">Overdue</option>
          <option value="partially_paid">Part paid</option>
          <option value="paid">Paid</option>
          <option value="void">Void</option>
        </Select>
        {!brandId && (
          <BrandPicker
            aria-label="Brand"
            className="sm:w-56"
            emptyLabel="All brands"
            value={brand}
            onChange={(id) => setBrand(id)}
          />
        )}
        <div className="sm:ml-auto">
          <NewInvoiceDialog projectId={projectId} brandId={brandId} onCreated={setOpenId} />
        </div>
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
              title={status !== "all" || brand ? "No invoices match." : "No invoices yet."}
            />
          }
        />
      </Card>
      <Dialog
        title="Invoice"
        variant="drawer"
        open={openId !== null}
        onOpenChange={(o) => !o && setOpenId(null)}
      >
        {openId && (
          <InvoiceEditor
            key={openId}
            id={openId}
            onOpenInvoice={setOpenId}
            onClose={() => setOpenId(null)}
          />
        )}
      </Dialog>
    </div>
  );
}

function NewInvoiceDialog({
  projectId,
  brandId,
  onCreated,
}: {
  projectId?: string;
  brandId?: string;
  onCreated: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [brand, setBrand] = useState(brandId ?? "");
  const [project, setProject] = useState(projectId ?? "");
  const [error, setError] = useState<string | null>(null);
  const projects = useProjects({
    services: "all",
    brandId: brand || "none",
    status: "all",
    stage: "all",
  });
  const create = useCreateInvoice();
  const toast = useToast();
  return (
    <Dialog
      title="New invoice"
      description="Starts as a draft. Creator fees and the Mira fee are separate lines."
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" fullWidth className="sm:w-auto">
          <Plus aria-hidden="true" className="size-4" /> New invoice
        </Button>
      }
    >
      <div className="space-y-4">
        {!brandId && (
          <Field label="Brand">
            {(c) => (
              <BrandPicker
                {...c}
                inline
                value={brand}
                onChange={(id) => {
                  setBrand(id);
                  setProject("");
                }}
              />
            )}
          </Field>
        )}
        {!projectId && brand && (
          <Field label="Project" hint="Needed to add creator-fee lines automatically.">
            {(c) => (
              <Select {...c} value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">No project (retainer / other)</option>
                {flatRows(projects.data).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <FieldError>{error}</FieldError>
        <Button
          variant="solid"
          fullWidth
          loading={create.isPending}
          onClick={() => {
            if (!brand) return setError("Pick a brand.");
            setError(null);
            create.mutate(
              { brand_id: brand, project_id: project || null },
              {
                onSuccess: (id) => {
                  toast("Draft created", "success");
                  setOpen(false);
                  onCreated(id);
                },
                onError: () => toast("Could not create the invoice.", "danger"),
              },
            );
          }}
        >
          Create draft
        </Button>
      </div>
    </Dialog>
  );
}
