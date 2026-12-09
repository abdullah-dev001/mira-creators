import { CalendarDays, List, ListChecks, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/toast-context";
import { cn } from "@/lib/cn";
import {
  useCreateDeliverable,
  useDeliverables,
  type DeliverableStatus,
  type DeliverableWithFiles,
  type ProjectRow,
} from "../api";
import { kindLabel, platformLabel } from "../format";
import { DeliverableCalendar } from "./DeliverableCalendar";
import { DeliverableDrawer } from "./DeliverableDrawer";
import { DeliverableForm } from "./DeliverableForm";
import { useIdentityGuard } from "./IdentityGuard";

export function DeliverablesTab({ project }: { project: ProjectRow }) {
  const [view, setView] = useState<"list" | "calendar">(
    project.service_key === "smm" ? "calendar" : "list",
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const deliverables = useDeliverables(project.id);
  const rows = flatRows(deliverables.data);
  const open = rows.find((d) => d.id === openId) ?? null;

  const columns: Column<DeliverableWithFiles>[] = [
    {
      header: "Deliverable",
      cell: (d) => (
        <button
          type="button"
          onClick={() => setOpenId(d.id)}
          className="flex min-h-11 cursor-pointer flex-col justify-center text-left sm:min-h-0"
        >
          <span className="font-semibold text-text hover:underline">{d.title}</span>
          <span className="text-xs text-muted">
            {[kindLabel(d.kind), platformLabel(d.platform)].filter(Boolean).join(" · ")}
          </span>
        </button>
      ),
    },
    {
      header: "Scheduled",
      cell: (d) => (d.scheduled_for ? <DateText value={d.scheduled_for} /> : "—"),
    },
    { header: "Due", cell: (d) => (d.due_date ? <DateText value={d.due_date} /> : "—") },
    { header: "Version", cell: (d) => (d.current_version ? `v${d.current_version}` : "—") },
    {
      header: "Status",
      cell: (d) => <StatusBadge status={d.status as DeliverableStatus} />,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="View" className="flex rounded-md bg-inset p-1">
          {(
            [
              ["list", "List", List],
              ["calendar", "Calendar", CalendarDays],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={cn(
                "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm px-3 text-sm font-semibold sm:min-h-9",
                view === value ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text",
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </button>
          ))}
        </div>
        <div className="ml-auto">
          <NewDeliverableDialog projectId={project.id} />
        </div>
      </div>

      {view === "list" || deliverables.isPending || deliverables.isError ? (
        <Card variant="surface" className="p-0">
          <ResponsiveList
            label="Deliverables"
            rows={rows}
            columns={columns}
            rowKey={(d) => d.id}
            isLoading={deliverables.isPending}
            isError={deliverables.isError}
            onRetry={() => deliverables.refetch()}
            footer={<LoadMore {...deliverables} />}
            empty={<EmptyState icon={ListChecks} title="No deliverables yet." />}
          />
        </Card>
      ) : (
        <>
          <DeliverableCalendar
            items={rows.map((d) => ({
              id: d.id,
              title: d.title,
              status: d.status,
              when: d.scheduled_for,
            }))}
            onOpen={setOpenId}
          />
          <LoadMore {...deliverables} />
        </>
      )}

      <DeliverableDrawer
        project={project}
        deliverable={open}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}

function NewDeliverableDialog({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const create = useCreateDeliverable(projectId);
  const toast = useToast();
  const identity = useIdentityGuard(projectId);
  return (
    <Dialog
      title="Add deliverable"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid">
          <Plus aria-hidden="true" className="size-4" />
          Add deliverable
        </Button>
      }
    >
      <DeliverableForm
        submitLabel="Add deliverable"
        pending={create.isPending}
        onSubmit={(values) =>
          identity.guard([values.title, values.caption], () =>
            create.mutate(values, {
              onSuccess: () => {
                toast("Deliverable added", "success");
                setOpen(false);
              },
              onError: () => toast("Could not add the deliverable. Try again.", "danger"),
            }),
          )
        }
      />
      {identity.dialog}
    </Dialog>
  );
}
