import { Bell } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { CountBadge } from "@/components/layout/CountBadge";
import { Button } from "@/components/ui/Button";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { LoadMore } from "@/components/ui/LoadMore";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import { flatRows } from "@/lib/pagination";
import {
  useMarkAllRead,
  useMarkRead,
  useMyBadges,
  useNotifications,
  type Notification,
} from "../api";
import { safeLink } from "../format";

/** Bell with the unread count. Opens a right drawer (desktop) / bottom sheet (phone). */
export function NotificationsMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const unread = useMyBadges().data?.unread_notifications ?? 0;
  return (
    <Dialog
      title="Notifications"
      variant="drawer"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <IconButton
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className={cn("relative", className)}
        >
          <Bell aria-hidden="true" className="size-[18px]" />
          <CountBadge
            count={unread}
            className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px]"
          />
        </IconButton>
      }
    >
      <NotificationList open={open} onNavigate={() => setOpen(false)} unread={unread} />
    </Dialog>
  );
}

type ListProps = { open: boolean; unread: number; onNavigate: () => void };

function NotificationList({ open, unread, onNavigate }: ListProps) {
  const list = useNotifications(open);
  const markAll = useMarkAllRead();
  const rows = flatRows(list.data);

  if (list.isPending) {
    return (
      <div role="status" aria-label="Loading notifications" className="space-y-3">
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    );
  }
  if (list.isError) {
    return (
      <EmptyState
        title="Notifications could not be loaded."
        action={
          <Button variant="outline" size="sm" onClick={() => list.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (!rows.length) return <EmptyState icon={Bell} title="You're all caught up." />;

  return (
    <div>
      {unread > 0 && (
        <div className="mb-2 flex justify-end">
          <Button variant="quiet" size="sm" onClick={() => markAll.mutate()}>
            Mark all read
          </Button>
        </div>
      )}
      <ul className="-mx-2 space-y-1">
        {rows.map((n) => (
          <NotificationItem key={n.id} n={n} onNavigate={onNavigate} />
        ))}
      </ul>
      <LoadMore
        hasNextPage={list.hasNextPage}
        isFetchingNextPage={list.isFetchingNextPage}
        fetchNextPage={list.fetchNextPage}
      />
    </div>
  );
}

function NotificationItem({ n, onNavigate }: { n: Notification; onNavigate: () => void }) {
  const navigate = useNavigate();
  const markRead = useMarkRead();
  const link = safeLink(n.link);
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          if (!n.read_at) markRead.mutate(n.id);
          if (link) {
            onNavigate();
            navigate(link);
          }
        }}
        className={cn(
          "flex w-full cursor-pointer items-start gap-3 rounded-md px-2 py-2.5 text-left hover:bg-inset",
          !n.read_at && "bg-inset/60",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full",
            n.read_at ? "bg-transparent" : "bg-accent",
          )}
        />
        <span className="min-w-0 flex-1">
          <span className={cn("block text-sm", !n.read_at && "font-bold")}>{n.title}</span>
          {n.body && <span className="block truncate text-xs text-muted">{n.body}</span>}
          <span className="block text-xs text-muted">
            <DateText value={n.created_at} relative />
            {!n.read_at && <span className="sr-only"> · unread</span>}
          </span>
        </span>
      </button>
    </li>
  );
}
