import { Send, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { MoneyText } from "@/components/ui/MoneyText";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/toast-context";
import type { ProjectRow } from "@/features/projects/api";
import {
  useCampaignCreators,
  useInviteApproved,
  useShareShortlist,
  type CampaignCreator,
} from "../api";
import { capitalise } from "../format";
import { AddCreatorsDialog } from "./AddCreatorsDialog";
import { CampaignCreatorDrawer } from "./CampaignCreatorDrawer";
import { MoneyCard } from "./MoneyCard";
import { CodeAvatar } from "./parts";

export function CreatorsTab({ project }: { project: ProjectRow }) {
  const rows = useCampaignCreators(project.id);
  const [openId, setOpenId] = useState<string | null>(null);
  const list = rows.data ?? [];
  const open = list.find((r) => r.id === openId) ?? null;
  const suggested = list.filter((r) => r.status === "suggested");
  const approved = list.filter((r) => r.status === "brand_approved");

  const columns: Column<CampaignCreator>[] = [
    {
      header: "Creator",
      cell: (r) => (
        <button
          type="button"
          onClick={() => setOpenId(r.id)}
          className="flex min-h-11 cursor-pointer items-center gap-3 text-left sm:min-h-0"
        >
          <CodeAvatar code={r.creators?.code ?? "??"} />
          <span className="min-w-0">
            <span className="block font-semibold text-text hover:underline">
              {r.creators?.code ?? "—"}
            </span>
            <span className="block truncate text-xs text-muted">
              {[
                r.creators?.niches[0] && capitalise(r.creators.niches[0]),
                r.creators?.follower_range,
              ]
                .filter(Boolean)
                .join(" · ") || "—"}
            </span>
          </span>
        </button>
      ),
    },
    { header: "Deliverable", cell: (r) => r.deliverables_summary ?? "—" },
    {
      header: "Fee",
      cell: (r) => (r.creator_fee === null ? "—" : <MoneyText amount={r.creator_fee} />),
    },
    { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
    { header: "Post", cell: (r) => (r.post_by ? <DateText value={r.post_by} /> : "—") },
  ];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2">
          <AddCreatorsDialog
            project={project}
            existing={list.map((r) => r.creator_id)}
            trigger={
              <Button variant="solid">
                <UserPlus aria-hidden="true" className="size-4" />
                Add creators
              </Button>
            }
          />
          {suggested.length > 0 && <ShareDialog projectId={project.id} rows={suggested} />}
          {approved.length > 0 && <InviteButton projectId={project.id} count={approved.length} />}
        </div>
        <Card variant="surface" className="p-0">
          <ResponsiveList
            label="Campaign creators"
            rows={list}
            columns={columns}
            rowKey={(r) => r.id}
            isLoading={rows.isPending}
            isError={rows.isError}
            onRetry={() => rows.refetch()}
            empty={
              <EmptyState icon={Users} title="No creators yet. Add some to build a shortlist." />
            }
          />
        </Card>
      </div>
      <MoneyCard projectId={project.id} rows={list} loading={rows.isPending} />
      <CampaignCreatorDrawer project={project} row={open} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ShareDialog({ projectId, rows }: { projectId: string; rows: CampaignCreator[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const share = useShareShortlist(projectId);
  const toast = useToast();
  const toggle = (id: string, on: boolean) =>
    setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
  return (
    <Dialog
      title="Share shortlist with brand"
      description="The brand sees code, city, niche, follower range, engagement band, fee and watermarked samples. Never names, handles or contacts."
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setPicked(rows.map((r) => r.id));
      }}
      trigger={
        <Button variant="outline">
          <Send aria-hidden="true" className="size-4" />
          Share shortlist
        </Button>
      }
    >
      <fieldset className="space-y-1">
        <legend className="sr-only">Creators to share</legend>
        {rows.map((r) => (
          <Checkbox
            key={r.id}
            label={`${r.creators?.code ?? "—"} · ${r.deliverables_summary ?? "no deliverables yet"}${
              r.campaign_creator_samples.length ? "" : " · no samples"
            }`}
            checked={picked.includes(r.id)}
            onChange={(e) => toggle(r.id, e.target.checked)}
          />
        ))}
      </fieldset>
      <Button
        variant="solid"
        fullWidth
        className="mt-4"
        disabled={picked.length === 0}
        loading={share.isPending}
        onClick={() =>
          share.mutate(picked, {
            onSuccess: (n) => {
              toast(`${n} shared with the brand`, "success");
              setOpen(false);
            },
            onError: () => toast("Could not share. Try again.", "danger"),
          })
        }
      >
        Share {picked.length}
      </Button>
    </Dialog>
  );
}

function InviteButton({ projectId, count }: { projectId: string; count: number }) {
  const invite = useInviteApproved(projectId);
  const toast = useToast();
  return (
    <Button
      variant="outline"
      loading={invite.isPending}
      onClick={() =>
        invite.mutate(undefined, {
          onSuccess: (n) => toast(`${n} invited`, "success"),
          onError: () => toast("Could not invite. Try again.", "danger"),
        })
      }
    >
      Invite approved ({count})
    </Button>
  );
}
