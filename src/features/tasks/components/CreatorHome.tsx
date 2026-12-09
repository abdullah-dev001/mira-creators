import { IdCard, Mail, Share, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { LoadMore } from "@/components/ui/LoadMore";
import { MoneyText } from "@/components/ui/MoneyText";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import { useMe } from "@/features/auth/api";
import {
  useMyCampaignTotals,
  useMyCampaigns,
  useRespondInvite,
  type MyCampaign,
} from "@/features/campaigns/api";
import { useMyPayoutTotals } from "@/features/money/api";
import { CreatorPayoutsCard } from "@/features/money/components/CreatorPayouts";
import { kitUrl, useMyMediaKit, useMyPrivate } from "@/features/media-kit/api";
import { formatDate, formatPKRCompact } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import { FEE_PENDING } from "../format";
import { CurrentTaskCard } from "./TasksPages";
import { CopyButton } from "./parts";

const cardTitle = "font-sans text-base font-bold tracking-body";
const HINT_KEY = "mira-install-hint-dismissed";

const today = () =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(),
  );

/** Creator home: current task, new invites, payments, media kit. Phone first. */
export function CreatorHome() {
  const me = useMe();
  const first = me.data?.full_name?.trim().split(/\s+/)[0];
  return (
    <>
      <header className="mb-5 space-y-1">
        <p className="text-sm text-muted">{today()}</p>
        <h1 className="text-h2">{first ? `Hi, ${first}.` : "Hi."}</h1>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <InstallHint />
          <CurrentTaskCard />
          <NewInvites />
        </div>
        <div className="space-y-4">
          <PaymentsCard />
          <MediaKitCard />
        </div>
      </div>
    </>
  );
}

/** iPhone only, not installed yet, until dismissed. Real install logic comes with the PWA (P15). */
function InstallHint() {
  const [hidden, setHidden] = useState(() => {
    if (typeof window === "undefined") return true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const installed =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return !ios || installed || localStorage.getItem(HINT_KEY) === "1";
  });
  if (hidden) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-surface p-4">
      <Share aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted" />
      <p className="flex-1 text-sm">
        Add Mira to your home screen to get alerts. Tap Share, then{" "}
        <b className="font-semibold">Add to Home Screen</b>.
      </p>
      <IconButton
        aria-label="Dismiss"
        onClick={() => {
          localStorage.setItem(HINT_KEY, "1");
          setHidden(true);
        }}
      >
        <X aria-hidden="true" className="size-4" />
      </IconButton>
    </div>
  );
}

function NewInvites() {
  // Same query as the Invites page; the filter also hides an invite once answered (optimistic).
  const campaigns = useMyCampaigns({ statuses: ["invited"] });
  const open = flatRows(campaigns.data).filter((c) => c.status === "invited");
  return (
    <section aria-labelledby="new-invites" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="new-invites" className="font-sans text-[17px] font-bold tracking-body">
          New invites
        </h2>
        {open.length > 0 && (
          <Link to="/app/creator/invites" className="text-sm font-semibold text-accent">
            See all
          </Link>
        )}
      </div>
      {campaigns.isPending ? (
        <Skeleton className="h-36" />
      ) : campaigns.isError ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load invites."
            action={
              <Button variant="outline" size="sm" onClick={() => campaigns.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : open.length === 0 ? (
        <Card variant="surface">
          <EmptyState icon={Mail} title="No new invites. Mira will send them here." />
        </Card>
      ) : (
        <ul className="space-y-3">
          {open.slice(0, 3).map((c) => (
            <li key={c.cc_id}>
              <InviteRow campaign={c} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InviteRow({ campaign: c }: { campaign: MyCampaign }) {
  const respond = useRespondInvite();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const answer = (a: "accept" | "decline") =>
    respond.mutate(
      { ccId: c.cc_id, answer: a },
      {
        onSuccess: () =>
          toast(a === "accept" ? "Accepted. Mira will send the agreement." : "Declined", "success"),
        onError: () => toast("Could not save your answer. Try again.", "danger"),
      },
    );
  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-semibold break-words">
          {c.project_title} <span className="font-normal text-muted">· {c.brand_name}</span>
        </p>
        {c.creator_fee !== null && (
          <span className="shrink-0 font-bold text-success">
            <MoneyText amount={c.creator_fee} />
          </span>
        )}
      </div>
      <p className="text-sm text-muted">
        {[c.deliverables_summary, c.post_by && `post by ${formatDate(c.post_by)}`]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="solid" loading={respond.isPending} onClick={() => answer("accept")}>
          Accept
        </Button>
        <Button variant="outline" disabled={respond.isPending} onClick={() => setConfirm(true)}>
          Decline
        </Button>
      </div>
      <Link
        to="/app/creator/invites"
        className="inline-flex text-[13px] font-semibold text-accent underline underline-offset-2"
      >
        Read the full brief
      </Link>
      <Dialog
        title="Decline this invite?"
        description="Mira will offer the spot to another creator. This cannot be undone."
        open={confirm}
        onOpenChange={setConfirm}
      >
        <div className="mt-4 flex gap-3">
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

const PAYOUT_NAMES: Record<string, string> = {
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
  bank: "Bank",
  payoneer: "Payoneer",
};

/** "JazzCash ••• 4821" from the creator's own private row. */
function usePayoutLabel() {
  const priv = useMyPrivate().data;
  if (!priv?.payout_method) return null;
  const number = (priv.payout_account as Record<string, string> | null)?.account_number ?? "";
  const last4 = number.replace(/\D/g, "").slice(-4);
  return `${PAYOUT_NAMES[priv.payout_method] ?? priv.payout_method}${last4 ? ` ••• ${last4}` : ""}`;
}

/** Pending = fees of campaigns from the contract until paid; paid this month from payouts. */
export function PaymentsCard() {
  const campaigns = useMyCampaigns({ statuses: FEE_PENDING });
  const totals = useMyCampaignTotals();
  const payout = usePayoutLabel();
  const paid = useMyPayoutTotals();
  const owed = flatRows(campaigns.data).filter((c) => c.creator_fee !== null);
  const pending = totals.data?.pending_fees ?? 0;

  return (
    <Card variant="surface" className="space-y-4">
      <h2 className={cardTitle}>Payments</h2>
      {campaigns.isPending || totals.isPending ? (
        <Skeleton className="h-24" />
      ) : campaigns.isError ? (
        <EmptyState
          title="Could not load payments."
          action={
            <Button variant="outline" size="sm" onClick={() => campaigns.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-inset p-3.5">
              <p className="text-[13px] text-muted">Pending</p>
              <p className="mt-1 font-serif text-2xl">{formatPKRCompact(pending)}</p>
              <p className="text-[13px] text-warning">After posting</p>
            </div>
            <div className="rounded-lg bg-inset p-3.5">
              <p className="text-[13px] text-muted">Paid this month</p>
              <p className="mt-1 font-serif text-2xl">
                {paid.data ? formatPKRCompact(paid.data.paid_this_month) : "—"}
              </p>
              <p className="text-[13px] text-muted">
                {paid.data && paid.data.paid_total > 0 ? "Paid by Mira" : "From your first payout"}
              </p>
            </div>
          </div>
          {owed.length > 0 && (
            <ul className="divide-y divide-border text-sm">
              {owed.map((c) => (
                <li key={c.cc_id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate">{c.project_title}</span>
                  <span className="shrink-0 text-warning">
                    <MoneyText amount={c.creator_fee ?? 0} />
                  </span>
                </li>
              ))}
              <li>
                <LoadMore {...campaigns} />
              </li>
            </ul>
          )}
          <p className="text-[13px] text-muted">
            {payout ? (
              <>Paid to: {payout}</>
            ) : (
              <Link to="/app/creator/media-kit" className="font-semibold text-accent">
                Add your payout details
              </Link>
            )}
          </p>
        </>
      )}
    </Card>
  );
}

function MediaKitCard() {
  const kit = useMyMediaKit();
  const link = kit.data?.enabled ? kitUrl(kit.data.token) : null;
  return (
    <Card variant="surface" className="space-y-2">
      <h2 className={cardTitle}>Your media kit</h2>
      <p className="text-sm text-muted">
        A public page with your niche and stats. Brands book you through Mira.
      </p>
      {kit.isPending ? (
        <Skeleton className="h-11" />
      ) : link ? (
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton value={link} label="Link" />
          <Link to="/app/creator/media-kit" className="text-sm font-semibold text-accent">
            Edit
          </Link>
        </div>
      ) : (
        <Link
          to="/app/creator/media-kit"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent"
        >
          <IdCard aria-hidden="true" className="size-4" />
          Set up your share link
        </Link>
      )}
    </Card>
  );
}

/** Payments page: summary + payout history. */
export function PaymentsPage() {
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Payments</h1>
      <div className="grid max-w-3xl items-start gap-4 md:grid-cols-2">
        <PaymentsCard />
        <CreatorPayoutsCard />
      </div>
    </>
  );
}
