import { MessageSquare } from "lucide-react";
import { useParams } from "react-router";
import { messagesPath, navHref } from "@/app/nav";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMe } from "@/features/auth/api";
import { cn } from "@/lib/cn";
import { useDefaultThread, useThreads } from "../api";
import { Conversation } from "./Conversation";
import { ThreadList } from "./ThreadList";

/**
 * Admin Inbox and brand/creator Messages. Phones: list, then the conversation full-screen.
 * From 768px: list and conversation side by side. A brand or creator with a single thread
 * ("Mira team") goes straight to the conversation.
 */
export function MessagesPage() {
  const me = useMe().data;
  const role = me?.role ?? "creator";
  const isAdmin = role === "admin";
  const { threadId } = useParams();
  const base = navHref(role, messagesPath(role));
  const defaultThread = useDefaultThread(!isAdmin);
  const threads = useThreads();
  const all = threads.data ?? [];

  const single = !isAdmin && all.length <= 1;
  const activeId = threadId ?? (single ? (all[0]?.id ?? defaultThread.data ?? undefined) : undefined);
  const active = all.find((t) => t.id === activeId);
  const loadingSingle = single && !activeId && (threads.isPending || defaultThread.isPending);
  const failedSingle = single && !activeId && (threads.isError || defaultThread.isError);

  return (
    // Fills the shell's main area edge to edge (cancels its padding).
    <div className="-m-[18px] flex h-[calc(100%+36px)] min-h-0 sm:-m-7 sm:h-[calc(100%+56px)]">
      <h1 className="sr-only">{isAdmin ? "Inbox" : "Messages"}</h1>
      {!single && (
        <aside
          aria-label="Conversations"
          className={cn(
            "min-h-0 w-full flex-col bg-surface md:flex md:w-80 md:shrink-0 md:border-r md:border-border lg:w-[340px]",
            threadId ? "hidden" : "flex",
          )}
        >
          <ThreadList
            threads={threads.data}
            isPending={threads.isPending}
            isError={threads.isError}
            onRetry={() => threads.refetch()}
            base={base}
            isAdmin={isAdmin}
          />
        </aside>
      )}

      {activeId ? (
        <Conversation
          key={activeId}
          threadId={activeId}
          thread={active}
          fullScreen={!single}
          backHref={single ? undefined : base}
        />
      ) : loadingSingle ? (
        <div role="status" aria-label="Loading messages" className="flex-1 space-y-4 p-5">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16 w-4/5" />
        </div>
      ) : failedSingle ? (
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            title="Could not open your messages."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  threads.refetch();
                  defaultThread.refetch();
                }}
              >
                Try again
              </Button>
            }
          />
        </div>
      ) : (
        <div className="hidden flex-1 items-center justify-center md:flex">
          <EmptyState icon={MessageSquare} title="Pick a conversation." />
        </div>
      )}
    </div>
  );
}
