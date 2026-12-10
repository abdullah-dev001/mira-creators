import { ArrowLeft, Copy, Eye, EyeOff, MessageCircle, Newspaper, Pencil, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Badge, type BadgeTone } from "@/components/ui/Chip";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/toast-context";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";
import { flatRows } from "@/lib/pagination";
import {
  useAdminMarkRead,
  useAdminPost,
  useAdminPosts,
  useAdminReply,
  useAdminStats,
  useAdminThread,
  useAdminThreads,
  useHideReply,
  useSeenList,
  useSetPostStatus,
  type AdminPost,
  type AdminStatusFilter,
  type SeenFilter,
} from "../api";
import { ADMIN_REPLY_MAX, audienceText, postState, whatsappText } from "../format";
import { PostCard } from "./PostCard";
import { PostEditor } from "./PostEditor";
import { ReplyComposer } from "./ReplyComposer";
import { Bubble, PostSkeletons } from "./UserPages";

const BASE = "/app/admin/announcements";

const STATE_TONE: Record<string, BadgeTone> = {
  draft: "muted",
  published: "success",
  unpublished: "warning",
  expired: "muted",
};
const STATE_LABEL: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
  expired: "Expired",
};

function PostMeta({ post }: { post: AdminPost }) {
  const state = postState(post);
  return (
    <>
      <Badge tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Badge>
      <Badge tone="default">{audienceText(post.audience, post.cities, post.niches)}</Badge>
      {post.expires_at && state !== "expired" && (
        <Badge tone="muted">Hides {formatRelative(post.expires_at)}</Badge>
      )}
    </>
  );
}

function useCopyForWhatsapp() {
  const toast = useToast();
  return async (post: AdminPost) => {
    try {
      await navigator.clipboard.writeText(whatsappText(post));
      toast("Copied for WhatsApp", "success");
    } catch {
      toast("Couldn't copy. Select the text and copy it by hand.", "danger");
    }
  };
}

function PostActions({ post, onEdit }: { post: AdminPost; onEdit: () => void }) {
  const copy = useCopyForWhatsapp();
  const setStatus = useSetPostStatus();
  const toast = useToast();
  const state = postState(post);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={onEdit}>
        <Pencil aria-hidden="true" className="mr-1.5 size-4" /> Edit
      </Button>
      <Button variant="outline" size="sm" onClick={() => copy(post)}>
        <Copy aria-hidden="true" className="mr-1.5 size-4" /> Copy for WhatsApp
      </Button>
      {state === "published" ? (
        <ConfirmButton
          trigger={
            <Button variant="outline" size="sm">
              Unpublish
            </Button>
          }
          title="Unpublish this announcement?"
          description="Brands and creators stop seeing it and its replies. You can publish it again later."
          confirmLabel="Unpublish"
          onConfirm={() => setStatus.mutateAsync({ id: post.id, status: "unpublished" })}
        />
      ) : state === "draft" || state === "unpublished" ? (
        <Button
          variant="solid"
          size="sm"
          loading={setStatus.isPending}
          onClick={() =>
            setStatus.mutate(
              { id: post.id, status: "published" },
              {
                onSuccess: () => toast("Published", "success"),
                onError: () => toast("Couldn't publish. Check the expiry date.", "danger"),
              },
            )
          }
        >
          Publish
        </Button>
      ) : null}
    </div>
  );
}

function PostStatsLine({ post }: { post: AdminPost }) {
  if (post.status === "draft") return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span className="inline-flex items-center gap-1">
        <Eye aria-hidden="true" className="size-3.5" /> Seen by {post.seen_count}
      </span>
      <span className="inline-flex items-center gap-1">
        <MessageCircle aria-hidden="true" className="size-3.5" />
        {post.thread_count} {post.thread_count === 1 ? "conversation" : "conversations"}
      </span>
      {post.unread_threads > 0 && <Badge tone="warning">{post.unread_threads} unread</Badge>}
    </p>
  );
}

/** Admin: every post (drafts too), newest first, with status filter. */
export function AdminAnnouncementsPage() {
  const [status, setStatus] = useState<AdminStatusFilter>("all");
  const posts = useAdminPosts(status);
  const rows = flatRows(posts.data);
  const [editing, setEditing] = useState<AdminPost | null>(null);
  const [open, setOpen] = useState(false);
  const edit = (p: AdminPost | null) => {
    setEditing(p);
    setOpen(true);
  };

  return (
    <div className="mx-auto max-w-[720px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-h2">Announcements</h1>
        <Button variant="solid" onClick={() => edit(null)}>
          <Plus aria-hidden="true" className="mr-1.5 size-4" /> New announcement
        </Button>
      </div>
      <div className="mb-4 flex items-center gap-2">
        <label htmlFor="ann-status" className="text-sm text-muted">
          Show
        </label>
        <Select
          id="ann-status"
          value={status}
          onChange={(e) => setStatus(e.target.value as AdminStatusFilter)}
          className="w-auto"
        >
          <option value="all">All</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
          <option value="unpublished">Unpublished</option>
          <option value="expired">Expired</option>
        </Select>
      </div>

      {posts.isPending ? (
        <PostSkeletons />
      ) : posts.isError ? (
        <EmptyState
          title="Could not load announcements."
          action={
            <Button variant="outline" size="sm" onClick={() => posts.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={status === "all" ? "No announcements yet." : "Nothing here."}
          action={
            status === "all" ? (
              <Button variant="outline" size="sm" onClick={() => edit(null)}>
                Write the first one
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id}>
              <PostCard
                post={p}
                href={`${BASE}/${p.id}`}
                meta={<PostMeta post={p} />}
                footer={
                  <div className="space-y-2.5 pt-1">
                    <PostStatsLine post={p} />
                    <PostActions post={p} onEdit={() => edit(p)} />
                  </div>
                }
              />
            </li>
          ))}
        </ul>
      )}
      <LoadMore
        hasNextPage={posts.hasNextPage}
        isFetchingNextPage={posts.isFetchingNextPage}
        fetchNextPage={posts.fetchNextPage}
        className="mt-3"
      />
      <PostEditor open={open} onOpenChange={setOpen} post={editing} />
    </div>
  );
}

/** Admin: one post, Seen X / Y, replies grouped by user, the seen-by list. ?user= opens a thread. */
export function AdminAnnouncementPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const user = params.get("user");
  const post = useAdminPost(id);
  const stats = useAdminStats(id);
  const [tab, setTab] = useState(params.get("tab") === "seen" ? "seen" : "replies");
  const [open, setOpen] = useState(false);

  const back = (
    <Link
      to={BASE}
      className="mb-3 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm text-muted hover:bg-inset hover:text-text"
    >
      <ArrowLeft aria-hidden="true" className="size-4" /> Announcements
    </Link>
  );

  if (post.isPending)
    return (
      <div className="mx-auto max-w-[720px]">
        {back}
        <PostSkeletons count={1} />
      </div>
    );
  if (post.isError || !post.data)
    return (
      <div className="mx-auto max-w-[720px]">
        {back}
        <EmptyState
          title={post.isError ? "Could not load this announcement." : "Announcement not found."}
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

  const p = post.data;
  const openThread = (participant: string | null) =>
    setParams(participant ? { user: participant } : {}, { replace: false });

  if (user) {
    return (
      <div className="mx-auto flex min-h-full max-w-[720px] flex-col">
        <h1 className="sr-only">Reply thread</h1>
        <button
          type="button"
          onClick={() => openThread(null)}
          className="mb-3 -ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm text-muted hover:bg-inset hover:text-text"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> All replies
        </button>
        <details className="mb-3 rounded-xl border border-border bg-surface px-4 py-2.5">
          <summary className="min-h-9 cursor-pointer py-1.5 text-sm text-muted">
            The post:{" "}
            <span className="text-text">
              {p.body.slice(0, 80)}
              {p.body.length > 80 ? "…" : ""}
            </span>
          </summary>
          <PostCard post={p} className="mt-2 border-0 px-0" />
        </details>
        <ThreadPanel id={id} participant={user} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[720px]">
      <h1 className="sr-only">Announcement</h1>
      {back}
      <PostCard
        post={p}
        meta={<PostMeta post={p} />}
        footer={
          <div className="pt-1">
            <PostActions post={p} onEdit={() => setOpen(true)} />
          </div>
        }
      />
      <PostEditor open={open} onOpenChange={setOpen} post={p} />

      {p.status !== "draft" && (
        <p className="mt-4 text-sm">
          <span className="font-bold">
            Seen {stats.data?.seen ?? "…"} / {stats.data?.audience ?? "…"}
          </span>{" "}
          <span className="text-muted">
            · {stats.data?.threads ?? 0} conversations
            {stats.data?.unread_threads ? ` · ${stats.data.unread_threads} unread` : ""}
          </span>
        </p>
      )}

      <div className="mt-4">
        <Tabs
          label="Announcement details"
          value={tab}
          onValueChange={setTab}
          tabs={[
            {
              value: "replies",
              label: "Replies",
              content: <ThreadList id={id} onOpen={(u) => openThread(u)} />,
            },
            { value: "seen", label: "Seen by", content: <SeenList id={id} /> },
          ]}
        />
      </div>
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  return <Badge tone="muted">{role === "brand" ? "Brand" : "Creator"}</Badge>;
}

function ThreadList({ id, onOpen }: { id: string; onOpen: (participant: string) => void }) {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const threads = useAdminThreads(id, filter);
  const rows = flatRows(threads.data);
  return (
    <div className="space-y-3 pt-3">
      <Segmented
        label="Show conversations"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "unread", label: "Unread" },
        ]}
      />
      {threads.isPending ? (
        <div role="status" aria-label="Loading conversations" className="space-y-2">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : threads.isError ? (
        <EmptyState
          title="Could not load replies."
          action={
            <Button variant="outline" size="sm" onClick={() => threads.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title={filter === "unread" ? "No unread replies." : "No replies yet."}
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {rows.map((t) => (
            <li key={t.participant_id}>
              <button
                type="button"
                onClick={() => onOpen(t.participant_id)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-inset"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-2 size-2 shrink-0 rounded-full",
                    t.unread ? "bg-badge" : "bg-transparent",
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-bold">{t.label}</span>
                    <RoleBadge role={t.role} />
                    {t.unread && <span className="sr-only">Unread</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-muted">
                    {t.last_from_admin ? "You: " : ""}
                    {t.last_body}
                  </span>
                </span>
                <time dateTime={t.last_reply_at} className="shrink-0 text-xs text-muted">
                  {formatRelative(t.last_reply_at)}
                </time>
              </button>
            </li>
          ))}
        </ul>
      )}
      <LoadMore
        hasNextPage={threads.hasNextPage}
        isFetchingNextPage={threads.isFetchingNextPage}
        fetchNextPage={threads.fetchNextPage}
      />
    </div>
  );
}

/** One user's thread. Admin's replies go only to this user (the database writes the thread). */
function ThreadPanel({ id, participant }: { id: string; participant: string }) {
  const thread = useAdminThread(id, participant);
  const reply = useAdminReply(id, participant);
  const hide = useHideReply(id, participant);
  const markRead = useAdminMarkRead();
  const allThreads = useAdminThreads(id, "all");
  const who = flatRows(allThreads.data).find((t) => t.participant_id === participant);
  const rows = flatRows(thread.data).slice().reverse();
  const end = useRef<HTMLDivElement>(null);

  const lastUser = rows.filter((r) => !r.from_admin && !r.pending).at(-1)?.id;
  useEffect(() => {
    markRead.mutate({ id, participant });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, participant, lastUser]);

  const lastId = rows.at(-1)?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  return (
    <section aria-labelledby="thread-title" className="flex flex-1 flex-col">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 id="thread-title" className="text-base font-bold">
          {who?.label ?? "Conversation"}
        </h2>
        {who && <RoleBadge role={who.role} />}
      </div>
      <p className="mb-3 text-xs text-muted">Only this person sees your replies here.</p>
      {thread.hasNextPage && (
        <div className="mb-2 flex justify-center">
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
      <div className="flex-1 pb-4">
        {thread.isPending ? (
          <div role="status" aria-label="Loading replies" className="space-y-2">
            <Skeleton className="h-12 w-2/3 rounded-2xl" />
            <Skeleton className="ml-auto h-12 w-2/3 rounded-2xl" />
          </div>
        ) : thread.isError ? (
          <p className="text-sm text-danger">
            Could not load this conversation.{" "}
            <button type="button" className="underline" onClick={() => thread.refetch()}>
              Try again
            </button>
          </p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted">No replies yet. Write the first one below.</p>
        ) : (
          <ol className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className={cn(r.hidden && "opacity-50")}>
                <Bubble
                  mine={r.from_admin}
                  pending={r.pending}
                  body={r.body}
                  at={r.created_at}
                  label={r.from_admin ? (r.author_label ?? "Mira team") : (who?.label ?? "User")}
                />
                {r.was_masked && r.original_body !== null && (
                  <details className="mt-1 text-xs text-muted">
                    <summary className="cursor-pointer">
                      Contact details were hidden · show original
                    </summary>
                    <p className="mt-1 rounded-md bg-inset px-2.5 py-1.5 [overflow-wrap:anywhere] whitespace-pre-wrap">
                      {r.original_body}
                    </p>
                  </details>
                )}
                {!r.from_admin && !r.pending && (
                  <button
                    type="button"
                    onClick={() => hide.mutate({ reply: r.id, hidden: !r.hidden })}
                    className="mt-0.5 inline-flex min-h-9 items-center gap-1 text-xs text-muted hover:text-text"
                  >
                    {r.hidden ? (
                      <>
                        <Eye aria-hidden="true" className="size-3.5" /> Hidden · show again
                      </>
                    ) : (
                      <>
                        <EyeOff aria-hidden="true" className="size-3.5" /> Hide reply
                      </>
                    )}
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
        <div ref={end} />
      </div>
      <ReplyComposer
        max={ADMIN_REPLY_MAX}
        placeholder="Reply to this person only"
        onSend={(body) => reply.mutateAsync(body)}
      />
    </section>
  );
}

function SeenList({ id }: { id: string }) {
  const [filter, setFilter] = useState<SeenFilter>("seen");
  const list = useSeenList(id, filter);
  const rows = flatRows(list.data);
  return (
    <div className="space-y-3 pt-3">
      <Segmented
        label="Seen filter"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "seen", label: "Seen" },
          { value: "unseen", label: "Not seen yet" },
        ]}
      />
      {list.isPending ? (
        <div role="status" aria-label="Loading" className="space-y-2">
          <Skeleton className="h-11 rounded-lg" />
          <Skeleton className="h-11 rounded-lg" />
        </div>
      ) : list.isError ? (
        <EmptyState
          title="Could not load the list."
          action={
            <Button variant="outline" size="sm" onClick={() => list.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Eye}
          title={filter === "seen" ? "Nobody has seen it yet." : "Everyone has seen it."}
        />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
          {rows.map((r) => (
            <li key={r.user_id} className="flex min-h-12 items-center gap-2 px-4 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">{r.label}</span>
              <RoleBadge role={r.role} />
              {r.seen_at && (
                <time dateTime={r.seen_at} className="shrink-0 text-xs text-muted">
                  {formatRelative(r.seen_at)}
                </time>
              )}
            </li>
          ))}
        </ul>
      )}
      <LoadMore
        hasNextPage={list.hasNextPage}
        isFetchingNextPage={list.isFetchingNextPage}
        fetchNextPage={list.fetchNextPage}
      />
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-md border border-border p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-9 rounded-sm px-3 text-sm",
            value === o.value ? "bg-inset font-bold text-text" : "text-muted hover:text-text",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
