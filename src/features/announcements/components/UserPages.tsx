import { ArrowLeft, Lock, MessageCircle, Newspaper } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { Skeleton } from "@/components/ui/Skeleton";
import { useMe } from "@/features/auth/api";
import { timeLabel, dayLabel } from "@/features/messages/format";
import { cn } from "@/lib/cn";
import { flatRows } from "@/lib/pagination";
import {
  useFeed,
  useHomeAnnouncement,
  useMarkRead,
  useMarkSeen,
  useMyThread,
  usePost,
  useReply,
  type FeedPost,
} from "../api";
import { REPLY_MAX } from "../format";
import { PostCard } from "./PostCard";
import { ReplyComposer } from "./ReplyComposer";

const base = (role: string) => `/app/${role}/announcements`;

export function PostSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading announcements" className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-32 rounded-xl" />
      ))}
    </div>
  );
}

function ReplyFooter({ post, href }: { post: FeedPost; href: string }) {
  return (
    <Link
      to={href}
      className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-muted hover:bg-inset hover:text-text"
    >
      <MessageCircle aria-hidden="true" className="size-4" />
      {post.has_thread ? "Your conversation with Mira" : "Reply privately to Mira"}
      {post.unread_replies > 0 && (
        <span className="rounded-full bg-badge px-1.5 text-xs font-bold text-badge-fg">
          {post.unread_replies} new
        </span>
      )}
    </Link>
  );
}

/** Brand / creator feed: pinned first, newest next. Loading it marks the loaded posts as seen. */
export function FeedPage() {
  const role = useMe().data?.role ?? "creator";
  const feed = useFeed();
  const posts = flatRows(feed.data);
  const markSeen = useMarkSeen();
  const sent = useRef(new Set<string>());
  // Posts that were new when this visit started keep their "New" mark after being marked seen.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());

  const unseenKey = posts
    .filter((p) => !p.seen)
    .map((p) => p.id)
    .join(",");
  useEffect(() => {
    if (!unseenKey || document.visibilityState !== "visible") return;
    const ids = unseenKey.split(",").filter((id) => !sent.current.has(id));
    if (!ids.length) return;
    ids.forEach((id) => sent.current.add(id));
    markSeen.mutate(ids, {
      onSuccess: () => setFresh((prev) => new Set([...prev, ...ids])),
    });
    // Only new unseen ids trigger a call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unseenKey]);

  return (
    <div className="mx-auto max-w-[640px]">
      <h1 className="mb-1 text-h2">Announcements</h1>
      <p className="mb-4 text-sm text-muted">
        News from Mira. Replies are private: only you and Mira see them.
      </p>
      {feed.isPending ? (
        <PostSkeletons />
      ) : feed.isError ? (
        <EmptyState
          title="Could not load announcements."
          action={
            <Button variant="outline" size="sm" onClick={() => feed.refetch()}>
              Try again
            </Button>
          }
        />
      ) : posts.length === 0 ? (
        <EmptyState icon={Newspaper} title="No announcements yet." />
      ) : (
        <ul className="space-y-3">
          {posts.map((p) => {
            const href = `${base(role)}/${p.id}`;
            return (
              <li key={p.id}>
                <PostCard
                  post={p}
                  href={href}
                  unseen={!p.seen || fresh.has(p.id)}
                  footer={<ReplyFooter post={p} href={href} />}
                />
              </li>
            );
          })}
        </ul>
      )}
      <LoadMore
        hasNextPage={feed.hasNextPage}
        isFetchingNextPage={feed.isFetchingNextPage}
        fetchNextPage={feed.fetchNextPage}
        className="mt-3"
      />
    </div>
  );
}

/** One post + the caller's private thread with Mira (and nobody else's). */
export function PostPage() {
  const { id = "" } = useParams();
  const role = useMe().data?.role ?? "creator";
  const post = usePost(id);
  const thread = useMyThread(id);
  const reply = useReply(id);
  const markRead = useMarkRead();
  const replies = flatRows(thread.data).slice().reverse();
  const end = useRef<HTMLDivElement>(null);

  // Opening the post (and every new reply from Mira while it is open) marks it read.
  const lastMira = replies.filter((r) => !r.from_me).at(-1)?.id;
  useEffect(() => {
    if (post.data) markRead.mutate(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, Boolean(post.data), lastMira]);

  const lastId = replies.at(-1)?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  const back = (
    <Link
      to={base(role)}
      className="mb-3 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-muted hover:bg-inset hover:text-text"
    >
      <ArrowLeft aria-hidden="true" className="size-4" /> Announcements
    </Link>
  );

  if (post.isPending)
    return (
      <div className="mx-auto max-w-[640px]">
        {back}
        <PostSkeletons count={1} />
      </div>
    );
  if (post.isError || !post.data)
    return (
      <div className="mx-auto max-w-[640px]">
        {back}
        <EmptyState
          title={
            post.isError
              ? "Could not load this announcement."
              : "This announcement is no longer available."
          }
          action={
            post.isError ? (
              <Button variant="outline" size="sm" onClick={() => post.refetch()}>
                Try again
              </Button>
            ) : undefined
          }
        />
      </div>
    );

  return (
    <div className="mx-auto flex min-h-full max-w-[640px] flex-col">
      <h1 className="sr-only">Announcement</h1>
      {back}
      <PostCard post={post.data} />

      <section aria-labelledby="my-thread" className="mt-5 flex-1 pb-4">
        <h2 id="my-thread" className="flex items-center gap-2 text-sm font-bold">
          <Lock aria-hidden="true" className="size-4 text-muted" /> Your private conversation with
          Mira
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Only you and the Mira team can see this. Contact details are hidden.
        </p>
        {thread.hasNextPage && (
          <div className="mt-3 flex justify-center">
            <Button
              variant="quiet"
              size="sm"
              loading={thread.isFetchingNextPage}
              onClick={() => thread.fetchNextPage()}
            >
              Load older
            </Button>
          </div>
        )}
        {thread.isPending ? (
          <div role="status" aria-label="Loading replies" className="mt-3 space-y-2">
            <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
            <Skeleton className="h-12 w-2/3 rounded-2xl" />
          </div>
        ) : thread.isError ? (
          <p className="mt-3 text-sm text-danger">
            Could not load your replies.{" "}
            <button type="button" className="underline" onClick={() => thread.refetch()}>
              Try again
            </button>
          </p>
        ) : replies.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No replies yet. Ask Mira anything about this post.
          </p>
        ) : (
          <ol className="mt-3 space-y-2">
            {replies.map((r, i) => {
              const day = dayLabel(r.created_at);
              const newDay = i === 0 || dayLabel(replies[i - 1].created_at) !== day;
              return (
                <li key={r.id}>
                  {newDay && <p className="my-2 text-center text-xs text-muted">{day}</p>}
                  <Bubble mine={r.from_me} pending={r.pending} body={r.body} at={r.created_at} />
                </li>
              );
            })}
          </ol>
        )}
        <div ref={end} />
      </section>

      <ReplyComposer
        max={REPLY_MAX}
        placeholder="Reply privately to Mira"
        onSend={(body) => reply.mutateAsync(body)}
      />
    </div>
  );
}

/** Plain text bubble. Mira's replies to the user may carry links; users' text never does. */
export function Bubble({
  mine,
  pending,
  body,
  at,
  label,
}: {
  mine: boolean;
  pending?: boolean;
  body: string;
  at: string;
  label?: string;
}) {
  return (
    <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-relaxed [overflow-wrap:anywhere] break-words whitespace-pre-wrap",
          mine ? "rounded-br-sm bg-primary text-primary-fg" : "rounded-bl-sm bg-inset text-text",
          pending && "opacity-60",
        )}
      >
        {body}
      </div>
      <span className="mt-0.5 px-1 text-[11px] text-muted">
        {label ?? (mine ? "You" : "Mira team")} · {pending ? "Sending…" : timeLabel(at)}
      </span>
    </div>
  );
}

/** Home: the newest unseen / unread announcement, else the pinned one. Hidden when none. */
export function HomeAnnouncementCard() {
  const role = useMe().data?.role ?? "creator";
  const card = useHomeAnnouncement();
  if (card.isPending) return <Skeleton className="h-28 rounded-xl" />;
  if (card.isError || !card.data) return null;
  const p = card.data;
  const href = `${base(role)}/${p.id}`;
  return (
    <section aria-labelledby="home-announcement" className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-announcement" className="font-sans text-base font-bold tracking-body">
          {!p.seen
            ? "New announcement"
            : p.unread_replies > 0
              ? "Mira replied"
              : "Pinned announcement"}
        </h2>
        <Link to={base(role)} className="text-sm text-accent hover:underline">
          All announcements
        </Link>
      </div>
      <PostCard
        post={p}
        href={href}
        unseen={!p.seen}
        footer={<ReplyFooter post={p} href={href} />}
      />
    </section>
  );
}

/** Admin home: replies waiting for an answer. */
export function AdminRepliesCard({ count }: { count: number }) {
  if (!count) return null;
  return (
    <Card variant="surface" className="flex items-center justify-between gap-3">
      <p className="text-sm">
        <span className="font-bold">{count}</span> announcement {count === 1 ? "reply" : "replies"}{" "}
        waiting
      </p>
      <Link to="/app/admin/announcements" className="text-sm text-accent hover:underline">
        Open
      </Link>
    </Card>
  );
}
