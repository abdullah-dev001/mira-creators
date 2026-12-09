import { ArrowLeft, MessageSquare, ShieldCheck } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMe } from "@/features/auth/api";
import { cn } from "@/lib/cn";
import {
  messagesOf,
  useMarkRead,
  useNewMessages,
  useThreadMessages,
  type Thread,
} from "../api";
import { MASKED_NOTICE, dayLabel, startsGroup } from "../format";
import { Composer } from "./Composer";
import { MessageItem } from "./MessageItem";

type Props = {
  threadId: string;
  thread: Thread | undefined;
  /** Phones: covers the whole screen (own header + safe areas). From 768px it sits in the page. */
  fullScreen: boolean;
  /** Back to the thread list (phones). */
  backHref?: string;
};

export function Conversation({ threadId, thread, fullScreen, backHref }: Props) {
  const me = useMe().data;
  const isAdmin = me?.role === "admin";
  const messages = useThreadMessages(threadId);
  useNewMessages(threadId, messages.isSuccess);
  const { mutate: markRead } = useMarkRead();
  const list = messagesOf(messages.data);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = messages;

  // Mark read when the newest message changes while the conversation is on screen.
  const newest = list.at(-1);
  const newestId = newest && !newest.pending ? newest.id : undefined;
  useEffect(() => {
    if (newestId && document.visibilityState === "visible") markRead(threadId);
  }, [newestId, threadId, markRead]);

  // Stay at the bottom unless the reader scrolled up; always jump down after an own message.
  const scroller = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && (nearBottom.current || newest?.is_me)) el.scrollTop = el.scrollHeight;
  }, [newest?.id, newest?.is_me]);

  // Older messages: "Load older" or reaching the top. The view keeps its place: after the
  // older page is put above, the scroll offset grows by exactly the height that was added.
  const anchor = useRef<{ height: number; top: number } | null>(null);
  const oldestId = list[0]?.id;
  const loadOlder = () => {
    const el = scroller.current;
    if (!el || !hasNextPage || isFetchingNextPage) return;
    anchor.current = { height: el.scrollHeight, top: el.scrollTop };
    fetchNextPage();
  };
  useLayoutEffect(() => {
    const el = scroller.current;
    const a = anchor.current;
    if (!el || !a || isFetchingNextPage) return;
    el.scrollTop = el.scrollHeight - a.height + a.top;
    anchor.current = null;
  }, [oldestId, isFetchingNextPage]);

  const noticeKey = `mira:masked-notice:${me?.id ?? ""}`;
  const [noticeSeen, setNoticeSeen] = useState(() => localStorage.getItem(noticeKey) === "1");
  const showNotice = !isAdmin && !noticeSeen && list.some((m) => m.is_me && m.was_masked);

  const title = thread?.title ?? (isAdmin ? "Conversation" : "Mira team");

  return (
    <section
      aria-label={`Conversation: ${title}`}
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col bg-bg",
        fullScreen &&
          "fixed inset-0 z-30 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:static md:z-auto md:p-0",
      )}
    >
      <header className="flex min-h-16 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-4">
        {backHref && (
          <Link
            to={backHref}
            aria-label="Back to conversations"
            className="inline-grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-inset hover:text-text md:hidden"
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </Link>
        )}
        <span className={cn(!backHref && "pl-2 md:pl-0")}>
          <Avatar name={title} size="sm" shape={thread?.kind === "brand_admin" ? "square" : "circle"} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-sans text-[15px] font-bold tracking-body">{title}</h2>
          {(thread?.subtitle || isAdmin) && (
            <p className="truncate text-xs text-muted">
              {thread?.subtitle ? `# ${thread.subtitle}` : ""}
              {isAdmin && thread
                ? `${thread.subtitle ? " · " : ""}${thread.kind === "brand_admin" ? "Brand" : "Creator"}`
                : ""}
            </p>
          )}
        </div>
        {thread?.archived && <Badge tone="muted">Archived</Badge>}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          if (el.scrollTop < 80) loadOlder();
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3"
      >
        {messages.isPending ? (
          <ul role="status" aria-label="Loading messages" className="space-y-5 p-5">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex gap-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/4" />
                  <Skeleton className={cn("h-4", i === 1 ? "w-3/5" : "w-4/5")} />
                </div>
              </li>
            ))}
          </ul>
        ) : messages.isError ? (
          <EmptyState
            title="Could not load messages."
            action={
              <Button variant="outline" size="sm" onClick={() => messages.refetch()}>
                Try again
              </Button>
            }
          />
        ) : list.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={
              isAdmin
                ? "No messages yet."
                : "No messages yet. Ask the Mira team anything about your work with us."
            }
          />
        ) : (
          <>
          {hasNextPage && (
            <div className="flex justify-center pt-3">
              <Button variant="quiet" size="sm" loading={isFetchingNextPage} onClick={loadOlder}>
                Load older
              </Button>
            </div>
          )}
          <ol aria-label="Messages">
            {list.map((m, i) => {
              const prev = list[i - 1];
              const newDay = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
              return (
                <Fragment key={m.id}>
                  {newDay && (
                    <li className="flex items-center gap-3 px-4 pt-4 pb-1 sm:px-5" aria-hidden="true">
                      <span className="h-px flex-1 bg-border" />
                      <span className="text-xs font-semibold text-muted">{dayLabel(m.created_at)}</span>
                      <span className="h-px flex-1 bg-border" />
                    </li>
                  )}
                  <MessageItem
                    message={m}
                    first={newDay || startsGroup(prev, m)}
                    viewerIsAdmin={isAdmin}
                  />
                </Fragment>
              );
            })}
          </ol>
          </>
        )}
      </div>

      {showNotice && (
        <div
          role="status"
          className="flex shrink-0 items-center gap-3 border-t border-border bg-inset px-4 py-2.5 text-[13px] sm:px-5"
        >
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-accent" />
          <p className="min-w-0 flex-1">{MASKED_NOTICE}</p>
          <Button
            variant="quiet"
            size="sm"
            onClick={() => {
              localStorage.setItem(noticeKey, "1");
              setNoticeSeen(true);
            }}
          >
            Got it
          </Button>
        </div>
      )}

      <Composer threadId={threadId} fullScreen={fullScreen} />
    </section>
  );
}
