import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import { notificationKeys } from "@/features/notifications/api";
import {
  FILE_TYPES,
  MAX_FILE_BYTES,
  readMime,
  sanitizeFileName,
  stripImageMetadata,
  stripPdf,
} from "@/features/projects/files";
import type { Database } from "@/lib/database.types";
import { PAGE_SIZE, pageParams, patchPages, toPage, type Pages } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import { MAX_ATTACHMENTS, MESSAGE_MAX } from "./format";

type Fn = Database["public"]["Functions"];
type ThreadRow = Fn["list_threads_page"]["Returns"][number];
type MessageRow = Fn["thread_messages_page"]["Returns"][number];

/** A thread as list_threads() returns it (brands/creators: title "Mira team", no ids). */
export type Thread = Omit<
  ThreadRow,
  "brand_id" | "creator_id" | "project_id" | "subtitle" | "last_message_at" | "last_body"
> & {
  brand_id: string | null;
  creator_id: string | null;
  project_id: string | null;
  subtitle: string | null;
  last_message_at: string | null;
  last_body: string | null;
};

export type Attachment = { path: string; name: string; size: number; mime: string };

export type Message = Omit<MessageRow, "attachments" | "original_body"> & {
  attachments: Attachment[];
  original_body: string | null;
  /** Optimistic copy, not stored yet. */
  pending?: boolean;
};

export type ThreadFilter = "all" | "brand_admin" | "creator_admin" | "unread";
export type ThreadFilters = { filter: ThreadFilter; search: string };

export const messageKeys = {
  all: ["messages"] as const,
  /** Prefix of every thread list / single-thread query. */
  threads: () => [...messageKeys.all, "threads"] as const,
  threadList: (f: ThreadFilters) => [...messageKeys.threads(), f] as const,
  threadInfo: (id: string) => [...messageKeys.threads(), "one", id] as const,
  unread: () => [...messageKeys.all, "unread"] as const,
  thread: (id: string) => [...messageKeys.all, "thread", id] as const,
  poll: (id: string) => [...messageKeys.all, "poll", id] as const,
  defaultThread: () => [...messageKeys.all, "default-thread"] as const,
  fileUrl: (path: string) => [...messageKeys.all, "file", path] as const,
};

// Freshness without realtime: list + badge every 60 s, the open conversation every 15 s,
// both only while the tab is visible (TanStack pauses intervals for hidden tabs).
const LIST_POLL = 60_000;
const THREAD_POLL = 15_000;

type ThreadCursor = { at: string; id: string };

/** Pages of the caller's threads, newest activity first; filter + search run in the database. */
export const useThreads = (filters: ThreadFilters) =>
  useInfiniteQuery({
    queryKey: messageKeys.threadList(filters),
    refetchInterval: LIST_POLL,
    refetchIntervalInBackground: false,
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("list_threads_page", {
        p_filter: filters.filter,
        p_search: filters.search.trim() || undefined,
        p_cursor: (pageParam as ThreadCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      const rows = data as (Thread & { sort_at: string })[];
      return toPage(rows, PAGE_SIZE, (r) => ({ at: r.sort_at, id: r.id }));
    },
  });

/** One thread's header data (the open conversation may not be on a loaded list page). */
export const useThreadInfo = (threadId: string | undefined) =>
  useQuery({
    queryKey: messageKeys.threadInfo(threadId ?? ""),
    enabled: Boolean(threadId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_threads_page", {
        p_thread: threadId!,
        p_limit: 1,
      });
      if (error) throw error;
      return ((data as Thread[])[0] ?? null) as Thread | null;
    },
  });

export const useUnreadCounts = () => {
  const signedIn = Boolean(useMe().data);
  return useQuery({
    queryKey: messageKeys.unread(),
    enabled: signedIn,
    refetchInterval: LIST_POLL,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_unread_counts");
      if (error) throw error;
      return data[0] ?? { unread_messages: 0, unread_threads: 0 };
    },
  });
};

type MessageCursor = { at: string; id: string };
type MessagePages = Pages<Message, MessageCursor>;
const cursorOf = (m: Message): MessageCursor => ({ at: m.created_at, id: m.id });

/**
 * The open conversation: pages[0] is the latest page, each next page is older (rows oldest first
 * inside a page). Not refetched as a whole: useNewMessages polls for newer rows and merges them.
 */
export const useThreadMessages = (threadId: string | undefined) =>
  useInfiniteQuery({
    queryKey: messageKeys.thread(threadId ?? ""),
    enabled: Boolean(threadId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("thread_messages_page", {
        p_thread: threadId!,
        p_cursor: (pageParam as MessageCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      const rows = data as unknown as Message[];
      // Older page cursor = the oldest row of this page.
      const page = toPage([...rows].reverse(), PAGE_SIZE, cursorOf);
      return { rows, next: page.next };
    },
  });

/** All loaded messages, oldest first. */
export const messagesOf = (data: { pages: { rows: Message[] }[] } | undefined) =>
  data ? [...data.pages].reverse().flatMap((p) => p.rows) : [];

const byTime = (a: Message, b: Message) =>
  a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);

/** Puts rows into the latest page: same id replaces (e.g. the optimistic copy), then re-sorts. */
function mergeLatest(client: QueryClient, threadId: string, rows: Message[]) {
  client.setQueryData<MessagePages>(messageKeys.thread(threadId), (data) => {
    if (!data?.pages.length) return { pages: [{ rows, next: null }], pageParams: [null] };
    const ids = new Set(rows.map((r) => r.id));
    const [latest, ...older] = data.pages;
    const merged = [...latest.rows.filter((r) => !ids.has(r.id)), ...rows].sort(byTime);
    return { ...data, pages: [{ ...latest, rows: merged }, ...older] };
  });
}

/** Overlap so a message committed a little after a later one is still picked up. */
const POLL_OVERLAP_MS = 30_000;

/**
 * Every 15 s (tab visible) and on focus: only messages newer than the last stored one
 * (minus a 30 s overlap, de-duplicated by id). A gap of a full page resets to the latest page.
 */
export function useNewMessages(threadId: string | undefined, enabled: boolean) {
  const client = useQueryClient();
  return useQuery({
    queryKey: messageKeys.poll(threadId ?? ""),
    enabled: Boolean(threadId) && enabled,
    refetchInterval: THREAD_POLL,
    refetchIntervalInBackground: false,
    staleTime: 10_000,
    queryFn: async () => {
      const id = threadId!;
      const stored = messagesOf(client.getQueryData<MessagePages>(messageKeys.thread(id)));
      const last = stored.filter((m) => !m.pending).at(-1);
      const after = last
        ? {
            at: new Date(new Date(last.created_at).getTime() - POLL_OVERLAP_MS).toISOString(),
            id: "00000000-0000-0000-0000-000000000000",
          }
        : undefined;
      const limit = 100;
      const { data, error } = await supabase.rpc("thread_messages_page", {
        p_thread: id,
        p_after: after,
        p_limit: limit,
      });
      if (error) throw error;
      const rows = data as unknown as Message[];
      if (after && rows.length >= limit) {
        await client.resetQueries({ queryKey: messageKeys.thread(id), exact: true });
      } else if (rows.length) {
        mergeLatest(client, id, rows);
      }
      return Date.now();
    },
  });
}

/** The brand's / creator's "Mira team" thread, created the first time it is needed. */
export const useDefaultThread = (enabled: boolean) => {
  const client = useQueryClient();
  return useQuery({
    queryKey: messageKeys.defaultThread(),
    enabled,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_default_thread");
      if (error) throw error;
      client.invalidateQueries({ queryKey: messageKeys.threads() });
      return data;
    },
  });
};

/** Admin: find or create the thread with a brand or a creator (optionally per project). */
export function useOpenThread() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { brandId?: string; creatorId?: string; projectId?: string }) => {
      const { data, error } = await supabase.rpc("admin_open_thread", {
        p_brand: input.brandId,
        p_creator: input.creatorId,
        p_project: input.projectId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: messageKeys.threads() }),
  });
}

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (threadId: string) => {
      const { error } = await supabase.rpc("mark_thread_read", { p_thread: threadId });
      if (error) throw error;
    },
    // The dot disappears at once; the badge follows from the server.
    onMutate: (threadId) => {
      patchPages<Thread>(client, messageKeys.threads(), (t) =>
        t.id === threadId ? { ...t, unread: 0 } : t,
      );
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: messageKeys.unread() });
      client.invalidateQueries({ queryKey: notificationKeys.badges });
    },
  });
}

export type SendInput = { threadId: string; body: string; files: File[] };

/**
 * Optimistic send: the message shows at once with a client id (also used as the row id, so the
 * refetch replaces it in place). Files are checked by their bytes, images lose their metadata,
 * then they go to message-files/{thread}/{uuid}.{ext}; the database checks path + object again.
 */
export function useSendMessage() {
  const client = useQueryClient();
  const isAdmin = useMe().data?.role === "admin";
  return useMutation({
    // Run (and fail) while offline instead of pausing: the composer gives the text back with an
    // error, rather than leaving the message on "Sending…" to go out later.
    networkMode: "always",
    mutationFn: async ({ threadId, body, files, id }: SendInput & { id: string }) => {
      if (body.length > MESSAGE_MAX) throw new Error("too-long");
      if (files.length > MAX_ATTACHMENTS) throw new Error("too-many");
      const attachments = [];
      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) throw new Error("size");
        const mime = await readMime(file);
        if (!mime) throw new Error("type");
        const blob =
          mime === "application/pdf" ? await stripPdf(file) : await stripImageMetadata(file, mime);
        if (blob.size > MAX_FILE_BYTES) throw new Error("size");
        const path = `${threadId}/${crypto.randomUUID()}.${FILE_TYPES[mime]}`;
        const { error } = await supabase.storage
          .from("message-files")
          .upload(path, blob, { contentType: mime, upsert: false });
        if (error) throw error;
        attachments.push({ path, name: sanitizeFileName(file.name) });
      }
      const { data, error } = await supabase
        .from("messages")
        .insert({ id, thread_id: threadId, body, attachments })
        .select("was_masked")
        .single();
      if (error) throw error;
      return data;
    },
    onMutate: async ({ threadId, body, files, id }) => {
      await client.cancelQueries({ queryKey: messageKeys.poll(threadId) });
      const optimistic: Message = {
        id,
        body,
        attachments: files.map((f) => ({
          path: "",
          name: f.name,
          size: f.size,
          mime: f.type || "application/octet-stream",
        })),
        was_masked: false,
        created_at: new Date().toISOString(),
        is_me: true,
        from_mira: isAdmin,
        sender_label: "You",
        original_body: null,
        pending: true,
      };
      mergeLatest(client, threadId, [optimistic]);
    },
    // Only the optimistic copy goes (polled rows that arrived meanwhile stay).
    onError: (_e, { threadId, id }) => {
      patchPages<Message>(client, messageKeys.thread(threadId), (m) => (m.id === id ? null : m));
    },
    // The poll fetches the stored row (same id) and replaces the optimistic copy in place.
    onSettled: (_d, _e, { threadId }) => {
      client.invalidateQueries({ queryKey: messageKeys.poll(threadId) });
      client.invalidateQueries({ queryKey: messageKeys.threads() });
    },
  });
}

/** Signed link (10 min) to an attachment; storage checks the caller is in the thread. */
export const useFileUrl = (path: string) =>
  useQuery({
    queryKey: messageKeys.fileUrl(path),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("message-files")
        .createSignedUrl(path, 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
