import { FileText, Mail } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { MoneyText } from "@/components/ui/MoneyText";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/toast-context";
import { Detail, PlainText } from "@/features/leads/components/parts";
import { briefEntries } from "@/features/projects/briefs";
import { formatDate } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import type { CcStatus } from "../format";
import { useMyCampaigns, useRespondInvite, type MyCampaign } from "../api";

/** Creator: open invites (accept / decline) and earlier answers. Brand name + brief only. */
/** Every status a creator sees except "invited" (answered invites and campaigns after them). */
const ANSWERED: CcStatus[] = [
  "accepted",
  "declined",
  "contracted",
  "drafting",
  "draft_submitted",
  "changes_requested",
  "draft_approved",
  "posted",
  "reported",
  "paid",
  "dropped",
];

export function InvitesPage() {
  const openQuery = useMyCampaigns({ statuses: ["invited"] });
  const answeredQuery = useMyCampaigns({ statuses: ANSWERED });
  // The status filter also moves an invite out of "waiting" the moment it is answered.
  const open = flatRows(openQuery.data).filter((c) => c.status === "invited");
  const answered = flatRows(answeredQuery.data);
  const campaigns = {
    isPending: openQuery.isPending || answeredQuery.isPending,
    isError: openQuery.isError || answeredQuery.isError,
    refetch: () => {
      openQuery.refetch();
      answeredQuery.refetch();
    },
  };
  const all = [...open, ...answered];
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Invites</h1>
      {campaigns.isPending ? (
        <div role="status" aria-label="Loading invites" className="space-y-3">
          <Skeleton className="h-48" />
          <Skeleton className="h-24" />
        </div>
      ) : campaigns.isError ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load your invites."
            action={
              <Button variant="outline" size="sm" onClick={() => campaigns.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : all.length === 0 ? (
        <Card variant="surface">
          <EmptyState icon={Mail} title="No invites yet. Mira will send them here." />
        </Card>
      ) : (
        <div className="max-w-2xl space-y-6">
          <section aria-labelledby="open-invites" className="space-y-3">
            <h2 id="open-invites" className="font-sans text-base font-bold tracking-body">
              Waiting for your answer · {open.length}
              {openQuery.hasNextPage ? "+" : ""}
            </h2>
            {open.length === 0 ? (
              <Card variant="surface">
                <EmptyState icon={Mail} title="You have answered every invite." />
              </Card>
            ) : (
              <>
                {open.map((c) => (
                  <InviteCard key={c.cc_id} campaign={c} />
                ))}
                <LoadMore {...openQuery} />
              </>
            )}
          </section>
          {answered.length > 0 && (
            <section aria-labelledby="answered" className="space-y-3">
              <h2 id="answered" className="font-sans text-base font-bold tracking-body">
                Your campaigns
              </h2>
              <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
                {answered.map((c) => (
                  <li key={c.cc_id} className="flex items-center justify-between gap-3 p-4 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.project_title}</span>
                      <span className="block truncate text-muted">{c.brand_name}</span>
                    </span>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
              <LoadMore {...answeredQuery} />
            </section>
          )}
        </div>
      )}
    </>
  );
}

/** The creator's part of the brief (the database already removed budget fields). */
function campaignBrief(c: MyCampaign) {
  return [
    ...briefEntries("influencer", c.brief),
    ...briefEntries("ugc", c.brief).filter((e) => ["video_length", "hooks"].includes(e.field.name)),
  ];
}

/** Brief rows + Mira's notes for this creator. */
/** With `emptyText`, an empty brief shows an EmptyState instead of nothing. */
export function CampaignBrief({
  campaign: c,
  emptyText,
}: {
  campaign: MyCampaign;
  emptyText?: string;
}) {
  const rows = campaignBrief(c);
  if (emptyText && rows.length === 0 && !c.brief_override?.trim()) {
    return <EmptyState icon={FileText} title={emptyText} />;
  }
  return (
    <>
      <dl className="divide-y divide-border">
        {rows.map(({ field, value }) => (
          <Detail key={field.name} label={field.label}>
            {field.type === "date" ? formatDate(value) : <PlainText>{value}</PlainText>}
          </Detail>
        ))}
      </dl>
      {c.brief_override && (
        <div className="space-y-1.5">
          <h4 className="text-sm text-muted">Notes for you</h4>
          <PlainText>{c.brief_override}</PlainText>
        </div>
      )}
    </>
  );
}

export function InviteCard({ campaign: c }: { campaign: MyCampaign }) {
  const respond = useRespondInvite();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const answer = (a: "accept" | "decline") =>
    // mutateAsync, not mutate callbacks: the card leaves the list optimistically and unmounts,
    // and callbacks passed to mutate() don't run after that.
    respond.mutateAsync({ ccId: c.cc_id, answer: a }).then(
      () =>
        toast(a === "accept" ? "Accepted. Mira will send the agreement." : "Declined", "success"),
      () => toast("Could not save your answer. Try again.", "danger"),
    );
  return (
    <Card variant="surface" className="space-y-4">
      <div className="flex items-start gap-3">
        {c.brand_logo_url ? (
          <img
            src={c.brand_logo_url}
            alt=""
            className="size-11 shrink-0 rounded-md object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-11 shrink-0 place-items-center rounded-md bg-avatar font-bold text-avatar-fg"
          >
            {c.brand_name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="font-sans text-[17px] font-bold tracking-body break-words">
            {c.project_title}
          </h3>
          <p className="text-sm text-muted">{c.brand_name}</p>
        </div>
      </div>
      <dl className="divide-y divide-border">
        {c.creator_fee !== null && (
          <Detail label="Your fee">
            <span className="font-bold">
              <MoneyText amount={c.creator_fee} />
            </span>
          </Detail>
        )}
        <Detail label="Deliverables">{c.deliverables_summary}</Detail>
        <Detail label="Post by">{c.post_by ? formatDate(c.post_by) : null}</Detail>
        <Detail label="Promo code">{c.promo_code}</Detail>
      </dl>
      <CampaignBrief campaign={c} />
      <div className="flex gap-2">
        <Button
          variant="solid"
          className="flex-1"
          loading={respond.isPending}
          onClick={() => answer("accept")}
        >
          Accept
        </Button>
        <Button variant="outline" disabled={respond.isPending} onClick={() => setConfirm(true)}>
          Decline
        </Button>
      </div>
      <Dialog
        title="Decline this invite?"
        description="Mira will offer the spot to another creator. This cannot be undone."
        open={confirm}
        onOpenChange={setConfirm}
      >
        <div className="flex gap-3">
          <Button variant="outline" fullWidth onClick={() => setConfirm(false)}>
            Keep it
          </Button>
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              setConfirm(false);
              answer("decline");
            }}
          >
            Decline
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}
