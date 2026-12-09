import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LEAD_STATUSES, useLeads, type Lead, type LeadStatus } from "../api";
import { Select } from "@/components/ui/Select";
import { SERVICE_OPTIONS } from "@/features/website/forms/shared";
import { serviceLabel, SOURCE_LABEL } from "../format";
import { LeadDrawer } from "./LeadDrawer";
import { NewLeadDialog } from "./NewLeadDialog";
import { StatusFilter } from "./parts";

export function LeadsPanel() {
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [source, setSource] = useState("");
  const [service, setService] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const leads = useLeads({ status, source, service });
  const filtered = status !== "all" || source !== "" || service !== "";
  const rows = flatRows(leads.data);
  const open = rows.find((l) => l.id === openId) ?? null;

  const columns: Column<Lead>[] = [
    {
      header: "Lead",
      cell: (l) => (
        <button
          type="button"
          onClick={() => setOpenId(l.id)}
          className="min-h-11 cursor-pointer text-left sm:min-h-0"
        >
          <span className="block font-semibold text-text hover:underline">
            {l.company || l.name}
          </span>
          <span className="block text-xs text-muted">{l.name}</span>
        </button>
      ),
    },
    { header: "Service", cell: (l) => serviceLabel(l.service_key) ?? "—" },
    { header: "Status", cell: (l) => <StatusBadge status={l.status} /> },
    {
      header: "Follow-up",
      cell: (l) => (l.next_follow_up ? <DateText value={l.next_follow_up} /> : "—"),
    },
    { header: "Received", cell: (l) => <DateText value={l.created_at} relative /> },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <StatusFilter label="Status" statuses={LEAD_STATUSES} value={status} onChange={setStatus} />
        <Select
          aria-label="Source"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="sm:w-44"
        >
          <option value="">Source: any</option>
          {Object.entries(SOURCE_LABEL).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Service"
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="sm:w-52"
        >
          <option value="">Service: any</option>
          {SERVICE_OPTIONS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </Select>
        <NewLeadDialog onCreated={(id) => setOpenId(id)} />
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Leads"
          rows={rows}
          columns={columns}
          rowKey={(l) => l.id}
          isLoading={leads.isPending}
          isError={leads.isError}
          onRetry={() => leads.refetch()}
          footer={<LoadMore {...leads} />}
          empty={
            <EmptyState title={filtered ? "No leads match these filters." : "No leads yet."} />
          }
        />
      </Card>
      <LeadDrawer lead={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
