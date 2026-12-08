import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LEAD_STATUSES, useLeads, type Lead, type LeadStatus } from "../api";
import { serviceLabel } from "../format";
import { LeadDrawer } from "./LeadDrawer";
import { StatusFilter } from "./parts";

export function LeadsPanel() {
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const leads = useLeads(status);
  const open = leads.data?.find((l) => l.id === openId) ?? null;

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
      <StatusFilter label="Status" statuses={LEAD_STATUSES} value={status} onChange={setStatus} />
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Leads"
          rows={leads.data ?? []}
          columns={columns}
          rowKey={(l) => l.id}
          isLoading={leads.isPending}
          isError={leads.isError}
          onRetry={() => leads.refetch()}
          empty={
            <EmptyState
              title={status === "all" ? "No leads yet." : "No leads with this status."}
            />
          }
        />
      </Card>
      <LeadDrawer lead={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
