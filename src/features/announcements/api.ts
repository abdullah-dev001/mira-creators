import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationKeys } from "@/features/notifications/api";
import { readMime, stripImageMetadata } from "@/features/projects/files";
import { PAGE_SIZE, pageParams, patchPages, toPage, type Pages } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import { IMAGE_MAX_BYTES, type Audience, type PostStatus } from "./format";
import type { PostForm } from "./schemas";

// Everything goes through RPCs: no announcement table is readable or writable from the client.

const BUCKET = "announcement-images";
/** The open thread is polled like an open message thread (no realtime). */
export const THREAD_POLL = 15_000;

export type FeedPost = {
  id: string;
  body: string;
  link_url: string | null;
  image_path: string | null;
  pinned: boolean;
  published_at: string;
  edited_at: string | null;
  expires_at: string | null;
  seen: boolean;
  unread_replies: number;
  has_thread: boolean;
};

export type MyReply = {
  id: string;
  body: string;
  from_me: boolean;
  created_at: string;
  pending?: boolean;
};

export type AdminPost = {
  id: string;
  body: string;
  link_url: string | null;
  image_path: string | null;
  pinned: boolean;
  status: PostStatus;
  audience: Audience;
  cities: string[];
  niches: string[];
  expires_at: string | null;
  published_at: string | null;
  edited_at: string | null;
  created_at: string;
  sort_at: string;
  seen_count: number;
  thread_count: number;
  unread_threads: number;
};

export type AdminThread = {
  participant_id: string;
  label: string;
  role: "brand" | "creator";
  last_reply_at: string;
  last_body: string | null;
  last_from_admin: boolean | null;
  unread: boolean;
  reply_count: number;
};

export type AdminReply = {
  id: string;
  body: string;
  original_body: string | null;
  was_masked: boolean;
  from_admin: boolean;
  author_label: string | null;
  hidden: boolean;
  created_at: string;
  pending?: boolean;
};

export type SeenRow = { user_id: string; label: string; role: string; seen_at: string | null };

export type AdminStatusFilter = "all" | "draft" | "published" | "unpublished" | "expired";
export type SeenFilter = "seen" | "unseen";

export const announcementKeys = {
  all: ["announcements"] as const,
  feed: () => [...announcementKeys.all, "feed"] as const,
  post: (id: string) => [...announcementKeys.all, "post", id] as const,
  home: () => [...announcementKeys.all, "home"] as const,
  thread: (id: string) => [...announcementKeys.all, "thread", id] as const,
  image: (path: string) => [...announcementKeys.all, "image", path] as const,
  admin: () => [...announcementKeys.all, "admin"] as const,
  adminList: (status: AdminStatusFilter) => [...announcementKeys.admin(), "list", status] as const,
  adminPost: (id: string) => [...announcementKeys.admin(), "post", id] as const,
  adminStats: (id: string) => [...announcementKeys.admin(), "stats", id] as const,
  adminThreads: (id: string, filter: string) =>
    [...announcementKeys.admin(), "threads", id, filter] as const,
  adminThread: (id: string, participant: string) =>
    [...announcementKeys.admin(), "thread", id, participant] as const,
  seen: (id: string, filter: SeenFilter) =>
    [...announcementKeys.admin(), "seen", id, filter] as const,
};

// Users ---------------------------------------------------------------------------------------------

type FeedCursor = { pinned: boolean; at: string; id: string };

/** Pinned first, then newest; only posts the database says this user may see. */
export function useFeed() {
  return useInfiniteQuery({
    queryKey: announcementKeys.feed(),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("announcement_feed_page", {
        p_cursor: pageParam as FeedCursor | null,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as FeedPost[], PAGE_SIZE, (p) => ({
        pinned: p.pinned,
        at: p.published_at,
        id: p.id,
      }));
    },
  });
}

export function usePost(id: string) {
  return useQuery({
    queryKey: announcementKeys.post(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("announcement_get", { p_id: id });
      if (error) throw error;
      return (data[0] as FeedPost | undefined) ?? null;
    },
  });
}

/** Home: the newest unseen / unread post, else the newest pinned one. */
export function useHomeAnnouncement() {
  return useQuery({
    queryKey: announcementKeys.home(),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("announcement_home_card");
      if (error) throw error;
      return (data[0] as FeedPost | undefined) ?? null;
    },
  });
}

type AtCursor = { at: string; id: string };

/** The caller's own thread under a post (newest first from the server). */
export function useMyThread(id: string) {
  return useInfiniteQuery({
    queryKey: announcementKeys.thread(id),
    ...pageParams,
    refetchInterval: THREAD_POLL,
    refetchIntervalInBackground: false,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("announcement_my_thread_page", {
        p_ann: id,
        p_cursor: pageParam as AtCursor | null,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as MyReply[], PAGE_SIZE, (r) => ({ at: r.created_at, id: r.id }));
    },
  });
}

function prependRow<Row>(data: Pages<Row> | undefined, row: Row): Pages<Row> | undefined {
  if (!data?.pages.length) return { pages: [{ rows: [row], next: null }], pageParams: [null] };
  const [first, ...rest] = data.pages;
  return { ...data, pages: [{ ...first, rows: [row, ...first.rows] }, ...rest] };
}

/** Optimistic: the reply shows at once; on error it is removed and the text comes back. */
export function useReply(id: string) {
  const client = useQueryClient();
  const key = announcementKeys.thread(id);
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error } = await supabase.rpc("announcement_reply", { p_ann: id, p_body: body });
      if (error) throw error;
      return data[0] as MyReply;
    },
    onMutate: async (body) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<Pages<MyReply>>(key);
      const temp: MyReply = {
        id: `temp-${crypto.randomUUID()}`,
        body,
        from_me: true,
        created_at: new Date().toISOString(),
        pending: true,
      };
      client.setQueryData<Pages<MyReply>>(key, (d) => prependRow(d, temp));
      return { before };
    },
    onError: (_e, _body, ctx) => client.setQueryData(key, ctx?.before),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: announcementKeys.post(id) });
    },
  });
}

function markSeenLocally(
  client: ReturnType<typeof useQueryClient>,
  ids: Set<string>,
  read?: string,
) {
  patchPages<FeedPost>(client, announcementKeys.feed(), (p) =>
    ids.has(p.id) ? { ...p, seen: true, unread_replies: p.id === read ? 0 : p.unread_replies } : p,
  );
}

/** Opening the feed marks the loaded posts as seen (own rows only, checked in the database). */
export function useMarkSeen() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase.rpc("announcement_mark_seen", { p_ids: ids.slice(0, 100) });
      if (error) throw error;
    },
    onSuccess: (_d, ids) => {
      markSeenLocally(client, new Set(ids));
      void client.invalidateQueries({ queryKey: notificationKeys.badges });
      void client.invalidateQueries({ queryKey: announcementKeys.home() });
    },
  });
}

/** Opening a post: seen + Mira's replies read. */
export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("announcement_mark_read", { p_ann: id });
      if (error) throw error;
    },
    onSuccess: (_d, id) => {
      markSeenLocally(client, new Set([id]), id);
      void client.invalidateQueries({ queryKey: notificationKeys.badges });
      void client.invalidateQueries({ queryKey: announcementKeys.home() });
    },
  });
}

/** Signed URL for a post image (10 min, cached 8). Storage checks the caller may see the post. */
export function useImageUrl(path: string | null) {
  return useQuery({
    queryKey: announcementKeys.image(path ?? ""),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

// Admin ---------------------------------------------------------------------------------------------

export function useAdminPosts(status: AdminStatusFilter) {
  return useInfiniteQuery({
    queryKey: announcementKeys.adminList(status),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("admin_announcements_page", {
        p_status: status,
        p_cursor: pageParam as AtCursor | null,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as AdminPost[], PAGE_SIZE, (p) => ({ at: p.sort_at, id: p.id }));
    },
  });
}

export function useAdminPost(id: string) {
  return useQuery({
    queryKey: announcementKeys.adminPost(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_announcement", { p_id: id });
      if (error) throw error;
      return (data[0] as AdminPost | undefined) ?? null;
    },
  });
}

export function useAdminStats(id: string) {
  return useQuery({
    queryKey: announcementKeys.adminStats(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_announcement_stats", { p_ann: id });
      if (error) throw error;
      return data[0] ?? { audience: 0, seen: 0, threads: 0, unread_threads: 0 };
    },
  });
}

/** JPEG re-encoded on a canvas: no EXIF / GPS / camera data, max 2000 px. */
async function uploadImage(postId: string, file: File) {
  const mime = await readMime(file);
  if (!mime || mime === "application/pdf") throw new Error("type");
  const body = await stripImageMetadata(file, "image/jpeg");
  if (body.size > IMAGE_MAX_BYTES) throw new Error("size");
  const path = `${postId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, body, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

export type SaveInput = {
  id: string;
  form: PostForm;
  /** New picture to upload, or null to remove the current one, or undefined to keep it. */
  image?: File | null;
  currentImage: string | null;
  publish?: boolean;
};

export function useSavePost() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, form, image, currentImage, publish }: SaveInput) => {
      const nextImage =
        image === undefined ? currentImage : image === null ? null : await uploadImage(id, image);
      const creatorsOnly = form.audience !== "brands";
      const { error } = await supabase.rpc("admin_announcement_save", {
        p_id: id,
        p_body: form.body.trim(),
        p_link_url: form.link_url.trim() || undefined,
        p_image_path: nextImage ?? undefined,
        p_pinned: form.pinned,
        p_expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : undefined,
        p_audience: form.audience,
        p_cities: creatorsOnly ? form.cities : [],
        p_niches: creatorsOnly ? form.niches : [],
        p_notify_again: form.notify_again,
      });
      if (error) {
        if (nextImage && nextImage !== currentImage) {
          await supabase.storage.from(BUCKET).remove([nextImage]);
        }
        throw error;
      }
      if (currentImage && nextImage !== currentImage) {
        await supabase.storage.from(BUCKET).remove([currentImage]);
      }
      if (publish) {
        const res = await supabase.rpc("admin_announcement_set_status", {
          p_ann: id,
          p_status: "published",
        });
        if (res.error) throw res.error;
      }
      return id;
    },
    onSettled: () => client.invalidateQueries({ queryKey: announcementKeys.all }),
  });
}

export function useSetPostStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "published" | "unpublished" }) => {
      const { error } = await supabase.rpc("admin_announcement_set_status", {
        p_ann: id,
        p_status: status,
      });
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: announcementKeys.all }),
  });
}

type ThreadCursor = { at: string; id: string };

export function useAdminThreads(id: string, filter: "all" | "unread") {
  return useInfiniteQuery({
    queryKey: announcementKeys.adminThreads(id, filter),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("admin_announcement_threads_page", {
        p_ann: id,
        p_filter: filter,
        p_cursor: pageParam as ThreadCursor | null,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as AdminThread[], PAGE_SIZE, (t) => ({
        at: t.last_reply_at,
        id: t.participant_id,
      }));
    },
  });
}

export function useAdminThread(id: string, participant: string) {
  return useInfiniteQuery({
    queryKey: announcementKeys.adminThread(id, participant),
    ...pageParams,
    refetchInterval: THREAD_POLL,
    refetchIntervalInBackground: false,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("admin_announcement_thread_page", {
        p_ann: id,
        p_participant: participant,
        p_cursor: pageParam as AtCursor | null,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as AdminReply[], PAGE_SIZE, (r) => ({ at: r.created_at, id: r.id }));
    },
  });
}

export function useAdminReply(id: string, participant: string) {
  const client = useQueryClient();
  const key = announcementKeys.adminThread(id, participant);
  return useMutation({
    mutationFn: async (body: string) => {
      const { error } = await supabase.rpc("admin_announcement_reply", {
        p_ann: id,
        p_participant: participant,
        p_body: body,
      });
      if (error) throw error;
    },
    onMutate: async (body) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<Pages<AdminReply>>(key);
      const temp: AdminReply = {
        id: `temp-${crypto.randomUUID()}`,
        body,
        original_body: null,
        was_masked: false,
        from_admin: true,
        author_label: "You",
        hidden: false,
        created_at: new Date().toISOString(),
        pending: true,
      };
      client.setQueryData<Pages<AdminReply>>(key, (d) => prependRow(d, temp));
      return { before };
    },
    onError: (_e, _b, ctx) => client.setQueryData(key, ctx?.before),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: [...announcementKeys.admin(), "threads", id] });
    },
  });
}

export function useAdminMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, participant }: { id: string; participant: string }) => {
      const { error } = await supabase.rpc("admin_announcement_mark_read", {
        p_ann: id,
        p_participant: participant,
      });
      if (error) throw error;
    },
    onSuccess: (_d, { id, participant }) => {
      patchPages<AdminThread>(client, [...announcementKeys.admin(), "threads", id], (t) =>
        t.participant_id === participant ? { ...t, unread: false } : t,
      );
      void client.invalidateQueries({ queryKey: notificationKeys.badges });
      void client.invalidateQueries({ queryKey: announcementKeys.adminPost(id) });
      void client.invalidateQueries({ queryKey: announcementKeys.adminStats(id) });
    },
  });
}

export function useHideReply(id: string, participant: string) {
  const client = useQueryClient();
  const key = announcementKeys.adminThread(id, participant);
  return useMutation({
    mutationFn: async ({ reply, hidden }: { reply: string; hidden: boolean }) => {
      const { error } = await supabase.rpc("admin_announcement_hide_reply", {
        p_reply: reply,
        p_hidden: hidden,
      });
      if (error) throw error;
    },
    onMutate: ({ reply, hidden }) => ({
      rollback: patchPages<AdminReply>(client, key, (r) => (r.id === reply ? { ...r, hidden } : r)),
    }),
    onError: (_e, _v, ctx) => ctx?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

type SeenCursor = { at?: string; label?: string; id: string };

export function useSeenList(id: string, filter: SeenFilter) {
  return useInfiniteQuery({
    queryKey: announcementKeys.seen(id, filter),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("admin_announcement_seen_page", {
        p_ann: id,
        p_filter: filter,
        p_cursor: pageParam as SeenCursor | null,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as SeenRow[], PAGE_SIZE, (r): SeenCursor =>
        filter === "seen"
          ? { at: r.seen_at ?? "", id: r.user_id }
          : { label: r.label, id: r.user_id },
      );
    },
  });
}
