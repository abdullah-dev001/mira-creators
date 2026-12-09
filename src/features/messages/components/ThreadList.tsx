import { MessageSquare, Search } from "lucide-react";
import { NavLink } from "react-router";
import { CountBadge } from "@/components/layout/CountBadge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadMore } from "@/components/ui/LoadMore";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/cn";
import type { Thread, ThreadFilter } from "../api";
import { listTime } from "../format";

const FILTERS: { value: ThreadFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "brand_admin", label: "Brands" },
  { value: "creator_admin", label: "Creators" },
  { value: "unread", label: "Unread" },
];

type Props = {
  /** Loaded pages, already filtered and searched by the database. */
  threads: Thread[];
  query: {
    isPending: boolean;
    isError: boolean;
    refetch: () => unknown;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
  filter: ThreadFilter;
  onFilter: (f: ThreadFilter) => void;
  search: string;
  onSearch: (s: string) => void;
  filtered: boolean;
  base: string;
  isAdmin: boolean;
};

export function ThreadList({
  threads: shown,
  query: list,
  filter,
  onFilter: setFilter,
  search: query,
  onSearch: setQuery,
  filtered,
  base,
  isAdmin,
}: Props) {
  const { isPending, isError } = list;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {isAdmin && (
        <div className="shrink-0 space-y-3 border-b border-border p-3 sm:p-4">
          <label className="relative block">
            <span className="sr-only">Search conversations</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brands or creators"
              className="pl-9 text-base sm:text-sm"
            />
          </label>
          <div role="group" aria-label="Filter conversations" className="flex gap-1.5 overflow-x-auto">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "h-9 shrink-0 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold transition",
                  filter === f.value ? "bg-primary text-primary-fg" : "bg-inset text-muted hover:text-text",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isPending ? (
          <ul role="status" aria-label="Loading conversations" className="space-y-1 p-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <li key={i} className="flex items-center gap-3 px-2 py-2.5">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </li>
            ))}
          </ul>
        ) : isError ? (
          <EmptyState
            title="Could not load conversations."
            action={
              <Button variant="outline" size="sm" onClick={() => list.refetch()}>
                Try again
              </Button>
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={
              filtered
                ? "No conversations match."
                : isAdmin
                  ? "No conversations yet. Start one from a brand, creator or project."
                  : "No conversations yet."
            }
          />
        ) : (
          <>
            <ul className="p-2">
              {shown.map((t) => (
                <li key={t.id}>
                  <ThreadRow thread={t} href={`${base}/${t.id}`} isAdmin={isAdmin} />
                </li>
              ))}
            </ul>
            <LoadMore {...list} />
          </>
        )}
      </div>
    </div>
  );
}

function ThreadRow({ thread: t, href, isAdmin }: { thread: Thread; href: string; isAdmin: boolean }) {
  const unread = t.unread > 0;
  return (
    <NavLink
      to={href}
      className={({ isActive }) =>
        cn(
          "flex min-h-16 items-center gap-3 rounded-md px-2.5 py-2.5 transition hover:bg-inset",
          isActive && "bg-inset",
        )
      }
    >
      <Avatar name={t.title} shape={t.kind === "brand_admin" ? "square" : "circle"} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-[15px]", unread ? "font-bold" : "font-semibold")}>
            {t.title}
          </span>
          {t.last_message_at && (
            <span className={cn("shrink-0 text-xs", unread ? "font-semibold text-accent" : "text-muted")}>
              {listTime(t.last_message_at)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <p className={cn("min-w-0 flex-1 truncate text-[13px]", unread ? "text-text" : "text-muted")}>
            {t.subtitle && <span className="font-semibold"># {t.subtitle} · </span>}
            {t.last_body ? `${t.last_from_me ? "You: " : ""}${t.last_body}` : "No messages yet"}
          </p>
          {isAdmin && (
            <Badge tone="muted" className="shrink-0">
              {t.kind === "brand_admin" ? "Brand" : "Creator"}
            </Badge>
          )}
          <CountBadge count={t.unread || undefined} />
        </div>
      </div>
    </NavLink>
  );
}
