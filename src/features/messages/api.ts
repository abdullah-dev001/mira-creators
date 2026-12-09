import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import {
  FILE_TYPES,
  MAX_FILE_BYTES,
  readMime,
  sanitizeFileName,
  stripImageMetadata,
} from "@/features/projects/files";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import { MAX_ATTACHMENTS, MESSAGE_MAX } from "./format";

type Fn = Database["public"]["Functions"];
type ThreadRow = Fn["list_threads"]["Returns"][number];
type MessageRow = Fn["thread_messages"]["Returns"][number];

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

export const messageKeys = {
  all: ["messages"] as const,
  threads: () => [...messageKeys.all, "threads"] as const,
  unread: () => [...messageKeys.all, "unread"] as const,
  thread: (id: string) => [...messageKeys.all, "thread", id] as const,
  defaultThread: () => [...messageKeys.all, "default-thread"] as const,
  fileUrl: (path: string) => [...messageKeys.all, "file", path] as const,
};

// Freshness without realtime: list + badge every 60 s, the open conversation every 15 s,
// both only while the tab is visible (TanStack pauses intervals for hidden tabs).
const LIST_POLL = 60_000;
const THREAD_POLL = 15_000;

export const useThreads = () =>
  useQuery({
    queryKey: messageKeys.threads(),
    refetchInterval: LIST_POLL,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("list_threads");
      if (error) throw error;
      return data as Thread[];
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

export const useThreadMessages = (threadId: string | undefined) =>
  useQuery({
    queryKey: messageKeys.thread(threadId ?? ""),
    enabled: Boolean(threadId),
    staleTime: 10_000,
    refetchInterval: THREAD_POLL,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("thread_messages", { p_thread: threadId! });
      if (error) throw error;
      return data as unknown as Message[];
    },
  });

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
      client.setQueryData<Thread[]>(messageKeys.threads(), (rows) =>
        rows?.map((t) => (t.id === threadId ? { ...t, unread: 0 } : t)),
      );
    },
    onSettled: () => client.invalidateQueries({ queryKey: messageKeys.unread() }),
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
    mutationFn: async ({ threadId, body, files, id }: SendInput & { id: string }) => {
      if (body.length > MESSAGE_MAX) throw new Error("too-long");
      if (files.length > MAX_ATTACHMENTS) throw new Error("too-many");
      const attachments = [];
      for (const file of files) {
        if (file.size > MAX_FILE_BYTES) throw new Error("size");
        const mime = await readMime(file);
        if (!mime) throw new Error("type");
        const blob = mime === "application/pdf" ? file : await stripImageMetadata(file, mime);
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
      const key = messageKeys.thread(threadId);
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Message[]>(key);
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
      client.setQueryData<Message[]>(key, (rows) => [...(rows ?? []), optimistic]);
      return { previous, key };
    },
    onError: (_e, _v, context) => {
      if (context) client.setQueryData(context.key, context.previous);
    },
    onSettled: (_d, _e, { threadId }) => {
      client.invalidateQueries({ queryKey: messageKeys.thread(threadId) });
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
