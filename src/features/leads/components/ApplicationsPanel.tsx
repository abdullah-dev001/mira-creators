import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  APPLICATION_STATUSES,
  useApplications,
  type ApplicationStatus,
  type CreatorApplication,
} from "../api";
import { ApplicationDrawer } from "./ApplicationDrawer";
import { StatusFilter } from "./parts";

export function ApplicationsPanel() {
  const [status, setStatus] = useState<ApplicationStatus | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const applications = useApplications(status);
  const rows = flatRows(applications.data);
  const open = rows.find((a) => a.id === openId) ?? null;

  const columns: Column<CreatorApplication>[] = [
    {
      header: "Creator",
      cell: (a) => (
        <button
          type="button"
          onClick={() => setOpenId(a.id)}
          className="min-h-11 cursor-pointer text-left sm:min-h-0"
        >
          <span className="block font-semibold text-text hover:underline">{a.full_name}</span>
          <span className="block text-xs text-muted">
            {[a.instagram_handle && `@${a.instagram_handle}`, a.city].filter(Boolean).join(" · ")}
          </span>
        </button>
      ),
    },
    { header: "Followers", cell: (a) => a.followers ?? "—" },
    {
      header: "Status",
      cell: (a) => <StatusBadge status={a.status as ApplicationStatus} />,
    },
    { header: "Applied", cell: (a) => <DateText value={a.created_at} relative /> },
  ];

  return (
    <div className="space-y-3">
      <StatusFilter
        label="Status"
        statuses={APPLICATION_STATUSES}
        value={status}
        onChange={setStatus}
      />
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Creator applications"
          rows={rows}
          columns={columns}
          rowKey={(a) => a.id}
          isLoading={applications.isPending}
          isError={applications.isError}
          onRetry={() => applications.refetch()}
          footer={<LoadMore {...applications} />}
          empty={
            <EmptyState
              title={
                status === "all" ? "No applications yet." : "No applications with this status."
              }
            />
          }
        />
      </Card>
      <ApplicationDrawer application={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
