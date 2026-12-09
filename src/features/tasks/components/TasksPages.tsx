import { CheckSquare, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Chip";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { MoneyText } from "@/components/ui/MoneyText";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  useMyCampaign,
  useMyCampaigns,
  useMyCurrentCampaign,
  type MyCampaign,
} from "@/features/campaigns/api";
import { CampaignBrief } from "@/features/campaigns/components/InvitesPage";
import { formatDate } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import { useMyTasks } from "../api";
import { DONE_WORK, dueText, OPEN_WORK, WORK_STATUSES } from "../format";
import { DraftUploadDialog } from "./DraftUpload";
import { CopyButton, DeliverableItem, InfoTile } from "./parts";

function Retry({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <Card variant="surface">
      <EmptyState
        title={title}
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </Card>
  );
}

/** Creator: campaigns from the contract on, open work first. */
export function TasksPage() {
  const openQuery = useMyCampaigns({ statuses: OPEN_WORK });
  const doneQuery = useMyCampaigns({ statuses: DONE_WORK });
  const open = flatRows(openQuery.data);
  const done = flatRows(doneQuery.data);
  const isPending = openQuery.isPending || doneQuery.isPending;
  const isError = openQuery.isError || doneQuery.isError;

  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Tasks</h1>
      {isPending ? (
        <div role="status" aria-label="Loading tasks" className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : isError ? (
        <Retry
          title="Could not load your tasks."
          onRetry={() => {
            openQuery.refetch();
            doneQuery.refetch();
          }}
        />
      ) : open.length + done.length === 0 ? (
        <Card variant="surface">
          <EmptyState
            icon={CheckSquare}
            title="No tasks yet. Accepted invites show here once the agreement is signed."
          />
        </Card>
      ) : (
        <div className="max-w-2xl space-y-6">
          {[
            { title: "Active", list: open, query: openQuery },
            { title: "Done", list: done, query: doneQuery },
          ].map(
            ({ title, list, query }) =>
              list.length > 0 && (
                <section key={title} className="space-y-3">
                  <h2 className="font-sans text-base font-bold tracking-body">
                    {title} · {list.length}
                    {query.hasNextPage ? "+" : ""}
                  </h2>
                  <ul className="space-y-3">
                    {list.map((c) => (
                      <li key={c.cc_id}>
                        <TaskRow campaign={c} />
                      </li>
                    ))}
                  </ul>
                  <LoadMore {...query} />
                </section>
              ),
          )}
        </div>
      )}
    </>
  );
}

function TaskRow({ campaign: c }: { campaign: MyCampaign }) {
  const due = OPEN_WORK.includes(c.status) ? dueText(c.next_draft_due) : null;
  return (
    <Link to={`/app/creator/tasks/${c.cc_id}`} className="block">
      <Card variant="surface" className="flex items-center gap-3 hover:border-accent">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-semibold">{c.project_title}</p>
          <p className="truncate text-sm text-muted">
            {[c.brand_name, c.deliverables_summary].filter(Boolean).join(" · ")}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {due ? <Badge tone="warning">{due}</Badge> : <StatusBadge status={c.status} />}
            {c.task_count > 0 && (
              <span className="text-xs text-muted">
                {c.live_count} of {c.task_count} live
              </span>
            )}
          </div>
        </div>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
      </Card>
    </Link>
  );
}

/** Creator: one campaign — brief, deliverables checklist, drafts, post links. */
export function TaskDetailPage() {
  const { ccId = "" } = useParams();
  const campaign = useMyCampaign(ccId);
  const tasks = useMyTasks(ccId);
  const c = campaign.data;
  const mine = flatRows(tasks.data);

  if (campaign.isPending) {
    return (
      <div role="status" aria-label="Loading task" className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (campaign.isError) {
    return <Retry title="Could not load this task." onRetry={() => campaign.refetch()} />;
  }
  if (!c || !WORK_STATUSES.includes(c.status)) {
    return (
      <Card variant="surface">
        <EmptyState icon={CheckSquare} title="Task not found." />
      </Card>
    );
  }
  return (
    <div className="max-w-2xl space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/app/creator/tasks" className="hover:text-text hover:underline">
          Tasks
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span className="truncate font-semibold text-text">{c.project_title}</span>
      </nav>
      <header className="space-y-1">
        <h1 className="text-h3 break-words sm:text-h2">{c.project_title}</h1>
        <p className="text-sm text-muted">
          {[c.brand_name, c.deliverables_summary].filter(Boolean).join(" · ")}
        </p>
      </header>

      <CampaignFacts campaign={c} />

      <section aria-labelledby="deliverables-h" className="space-y-3">
        <h2 id="deliverables-h" className="font-sans text-base font-bold tracking-body">
          Deliverables
        </h2>
        {tasks.isPending ? (
          <Skeleton className="h-40" />
        ) : tasks.isError ? (
          <Retry title="Could not load your deliverables." onRetry={() => tasks.refetch()} />
        ) : mine.length === 0 ? (
          <Card variant="surface">
            <EmptyState
              icon={CheckSquare}
              title="Mira is setting up your deliverables. They will show here."
            />
          </Card>
        ) : (
          <Card variant="surface" className="p-0">
            <ul className="divide-y divide-border">
              {mine.map((t) => (
                <DeliverableItem key={t.id} task={t} />
              ))}
            </ul>
            <LoadMore {...tasks} />
          </Card>
        )}
      </section>

      <section aria-labelledby="brief-h" className="space-y-3">
        <h2 id="brief-h" className="font-sans text-base font-bold tracking-body">
          Brief
        </h2>
        <Card variant="surface" className="space-y-3">
          <CampaignBrief campaign={c} emptyText="Mira will add the brief here soon" />
        </Card>
      </section>
    </div>
  );
}

/** Post date, fee and promo code tiles. */
function CampaignFacts({ campaign: c }: { campaign: MyCampaign }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <InfoTile label="Post date">{c.post_by ? formatDate(c.post_by) : "To be confirmed"}</InfoTile>
      <InfoTile label="Your fee">
        {c.creator_fee !== null ? <MoneyText amount={c.creator_fee} /> : "To be confirmed"}
      </InfoTile>
      {c.promo_code && (
        <div className="col-span-2 flex items-center justify-between gap-3 rounded-lg bg-inset px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] text-muted">Promo code</p>
            <p className="truncate text-lg font-bold tracking-wide">{c.promo_code}</p>
          </div>
          <CopyButton value={c.promo_code} label="Promo code" />
        </div>
      )}
    </div>
  );
}

/** Home: the task to look at first, with "Upload draft" and "Brief". */
export function CurrentTaskCard() {
  const current = useMyCurrentCampaign();
  const c = current.data ?? null;
  const tasks = useMyTasks(c?.cc_id ?? "");
  const [upload, setUpload] = useState(false);
  const [brief, setBrief] = useState(false);

  if (current.isPending) return <Skeleton className="h-72" />;
  if (current.isError) {
    return <Retry title="Could not load your task." onRetry={() => current.refetch()} />;
  }
  if (!c) {
    return (
      <Card variant="surface">
        <EmptyState icon={CheckSquare} title="No task right now. New invites show below." />
      </Card>
    );
  }
  const mine = flatRows(tasks.data);
  const next = mine.find((t) => t.can_upload);
  const due = dueText(c.next_draft_due);
  const platforms = [...new Set(mine.map((t) => t.platform).filter(Boolean))];

  return (
    <Card variant="surface" className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 text-xs font-bold tracking-[0.08em] text-muted uppercase">
          Your task <span className="normal-case">· {c.brand_name}</span>
        </p>
        {due && <Badge tone="warning">{due}</Badge>}
      </div>
      <div>
        <h2 className="text-h3 break-words">{c.project_title}</h2>
        <p className="text-sm text-muted">
          {[c.deliverables_summary, ...platforms.map((p) => p && p[0].toUpperCase() + p.slice(1))]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <CampaignFacts campaign={c} />
      <div className="flex gap-2.5">
        {next ? (
          <Button variant="solid" size="lg" className="flex-1" onClick={() => setUpload(true)}>
            Upload draft
          </Button>
        ) : (
          <Link
            to={`/app/creator/tasks/${c.cc_id}`}
            className="inline-flex h-[52px] flex-1 items-center justify-center rounded-md bg-primary px-5 text-[15px] font-bold text-primary-fg hover:brightness-110"
          >
            Open task
          </Link>
        )}
        <Button variant="outline" size="lg" onClick={() => setBrief(true)}>
          Brief
        </Button>
      </div>
      {next && <DraftUploadDialog task={next} open={upload} onOpenChange={setUpload} />}
      <Dialog title={`Brief · ${c.project_title}`} open={brief} onOpenChange={setBrief}>
        <div className="mt-3 space-y-3">
          <CampaignBrief campaign={c} emptyText="Mira will add the brief here soon" />
          <Link
            to={`/app/creator/tasks/${c.cc_id}`}
            className="inline-flex text-sm font-semibold text-accent underline underline-offset-2"
          >
            Open the full task
          </Link>
        </div>
      </Dialog>
    </Card>
  );
}
