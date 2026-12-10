import { AlarmClock, Bell } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { flatRows } from "@/lib/pagination";
import { AdminRepliesCard } from "@/features/announcements/components/UserPages";
import { useAdminToday, useMarkRead, useMyBadges, useNotifications } from "../api";
import { safeLink } from "../format";

const DUE_ITEMS = [
  {
    key: "overdue_deliverables",
    label: "Deliverables past due",
    href: "/app/admin/projects?overdue=1",
  },
  { key: "overdue_invoices", label: "Invoices overdue", href: "/app/admin/money" },
  { key: "follow_ups_due", label: "Lead follow-ups due", href: "/app/admin/brands?tab=leads" },
  { key: "payouts_due", label: "Creator payouts due", href: "/app/admin/money?tab=payouts" },
] as const;

/** Admin Home: unread notifications + what is overdue today. */
export function AdminToday() {
  const badges = useMyBadges();
  return (
    <>
      <h1 className="mb-4 text-h2">Today</h1>
      <div className="mb-4 empty:hidden">
        <AdminRepliesCard count={badges.data?.unread_announcements ?? 0} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <UnreadCard />
        <DueCard />
      </div>
    </>
  );
}

function DueCard() {
  const today = useAdminToday();
  const items = DUE_ITEMS.map((i) => ({ ...i, count: today.data?.[i.key] ?? 0 })).filter(
    (i) => i.count > 0,
  );
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">Overdue and due</h2>
      {today.isPending ? (
        <div role="status" aria-label="Loading due items" className="space-y-2">
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      ) : today.isError ? (
        <EmptyState
          title="Could not load due items."
          action={
            <Button variant="outline" size="sm" onClick={() => today.refetch()}>
              Try again
            </Button>
          }
        />
      ) : !items.length ? (
        <EmptyState icon={AlarmClock} title="Nothing overdue." />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((i) => (
            <li key={i.key}>
              <Link
                to={i.href}
                className="flex min-h-11 items-center justify-between gap-3 hover:underline"
              >
                <span className="text-sm">{i.label}</span>
                <span className="font-bold text-danger">{i.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function UnreadCard() {
  const list = useNotifications(true);
  const markRead = useMarkRead();
  const navigate = useNavigate();
  const unread = flatRows(list.data)
    .filter((n) => !n.read_at)
    .slice(0, 12);
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">New for you</h2>
      {list.isPending ? (
        <div role="status" aria-label="Loading notifications" className="space-y-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : list.isError ? (
        <EmptyState
          title="Could not load notifications."
          action={
            <Button variant="outline" size="sm" onClick={() => list.refetch()}>
              Try again
            </Button>
          }
        />
      ) : !unread.length ? (
        <EmptyState icon={Bell} title="You're all caught up." />
      ) : (
        <ul className="divide-y divide-border">
          {unread.map((n) => {
            const link = safeLink(n.link);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  className="w-full cursor-pointer py-2.5 text-left hover:underline"
                  onClick={() => {
                    markRead.mutate(n.id);
                    if (link) navigate(link);
                  }}
                >
                  <span className="block text-sm font-bold">{n.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {n.body && <>{n.body} · </>}
                    <DateText value={n.created_at} relative />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
