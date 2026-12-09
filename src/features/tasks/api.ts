import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { campaignKeys } from "@/features/campaigns/api";
import { FILE_TYPES, MAX_FILE_BYTES, readMime, stripImageMetadata, stripPdf } from "@/features/projects/files";
import type { Database } from "@/lib/database.types";
import { PAGE_SIZE, pageParams, patchPages, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";

type Row = Database["public"]["Functions"]["my_tasks_page"]["Returns"][number];
type NullableColumns =
  | "platform"
  | "due_date"
  | "scheduled_for"
  | "caption"
  | "creator_feedback"
  | "published_url"
  | "published_at"
  | "upload_folder";

/** One draft version the creator sent: an uploaded image/PDF or their own Drive link. */
export type DraftFile = {
  id: string;
  version: number;
  storage_path: string | null;
  external_url: string | null;
  mime: string | null;
  note: string | null;
  created_at: string;
};

/** A creator's deliverable, from my_tasks() (never internal or brand feedback). */
export type Task = Omit<Row, "files" | NullableColumns> & {
  [K in NullableColumns]: Row[K] | null;
} & { files: DraftFile[] };

export const taskKeys = {
  all: ["my-tasks"] as const,
  list: (ccId: string) => ["my-tasks", ccId] as const,
  draftUrl: (path: string) => ["my-draft-url", path] as const,
};

type TaskCursor = { due: string; at: string; id: string };

/** Pages of one campaign's deliverables (due date first, undated last). */
export const useMyTasks = (ccId: string) =>
  useInfiniteQuery({
    queryKey: taskKeys.list(ccId),
    enabled: Boolean(ccId),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("my_tasks_page", {
        p_cc: ccId,
        p_cursor: (pageParam as TaskCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      const rows = data as unknown as (Task & { sort_due: string; sort_at: string })[];
      return toPage(rows, PAGE_SIZE, (r) => ({ due: r.sort_due, at: r.sort_at, id: r.id }));
    },
  });

/** A task moves the campaign status too, so invites/home refresh with it. */
function useInvalidateTasks() {
  const client = useQueryClient();
  return () => {
    client.invalidateQueries({ queryKey: taskKeys.all });
    client.invalidateQueries({ queryKey: campaignKeys.myCampaigns });
  };
}

export type DraftInput =
  | { source: "upload"; task: Task; file: File; note?: string; onProgress?: (pct: number) => void }
  | { source: "link"; task: Task; url: string; note?: string };

/**
 * Sends one new draft version. Images lose their metadata first; the type comes from the bytes.
 * The path is {project}/{deliverable}/{version}-{uuid}.{ext}; the database checks it is the
 * creator's own deliverable and that the object exists.
 */
export function useSubmitDraft() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: async (input: DraftInput) => {
      const note = input.note?.trim() || undefined;
      if (input.source === "link") {
        const { error } = await supabase.rpc("creator_submit_draft", {
          p_deliverable: input.task.id,
          p_external_url: input.url.trim(),
          p_note: note,
        });
        if (error) throw error;
        return;
      }
      if (input.file.size > MAX_FILE_BYTES) throw new Error("size");
      const mime = await readMime(input.file);
      if (!mime) throw new Error("type");
      const body: Blob =
        mime === "application/pdf"
          ? await stripPdf(input.file)
          : await stripImageMetadata(input.file, mime);
      if (body.size > MAX_FILE_BYTES) throw new Error("size");
      if (!input.task.upload_folder) throw new Error("closed");
      const version = input.task.current_version + 1;
      const path = `${input.task.upload_folder}/${version}-${crypto.randomUUID()}.${FILE_TYPES[mime]}`;
      await uploadWithProgress(path, body, mime, input.onProgress);
      const { error } = await supabase.rpc("creator_submit_draft", {
        p_deliverable: input.task.id,
        p_storage_path: path,
        p_note: note,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

/**
 * Same request as supabase-js `upload` (the creator's own token, so storage RLS checks the folder
 * and records the creator as owner), but through XHR so slow mobile data shows a progress bar.
 */
async function uploadWithProgress(
  path: string,
  body: Blob,
  mime: string,
  onProgress?: (pct: number) => void,
) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("failed");
  const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/deliverables/${path}`;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("content-type", mime);
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error("failed")));
    xhr.onerror = () => reject(new Error("failed"));
    xhr.send(body);
  });
}

export function useAddPostLink() {
  const invalidate = useInvalidateTasks();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, url }: { id: string; url: string }) => {
      const { error } = await supabase.rpc("creator_add_post_link", {
        p_deliverable: id,
        p_url: url.trim(),
      });
      if (error) throw error;
    },
    // Shown at once; rolled back if the database refuses.
    onMutate: async ({ id, url }) => {
      await client.cancelQueries({ queryKey: taskKeys.all });
      const rollback = patchPages<Task>(client, taskKeys.all, (t) =>
        t.id === id ? { ...t, published_url: url, status: "published" } : t,
      );
      return { rollback };
    },
    onError: (_e, _v, context) => context?.rollback(),
    onSettled: invalidate,
  });
}

/** Signed link (10 min) to one of the creator's own uploaded drafts. */
export const useDraftUrl = (path: string | null) =>
  useQuery({
    queryKey: taskKeys.draftUrl(path ?? ""),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("deliverables")
        .createSignedUrl(path as string, 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
