import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import type { ServiceKey } from "@/features/services/api";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import {
  FILE_TYPES,
  MAX_FILE_BYTES,
  readMime,
  sanitizeFileName,
  stripImageMetadata,
  watermarkImage,
} from "./files";

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];

/** Internal fields (fees, internal notes) are not selectable: admin reads them via RPC. */
export type Project = Pick<
  Tables["projects"]["Row"],
  | "id"
  | "brand_id"
  | "service_key"
  | "title"
  | "slug"
  | "status"
  | "stage"
  | "start_date"
  | "due_date"
  | "owner_id"
  | "brief"
  | "visible_to_brand"
  | "archived_at"
  | "created_at"
  | "updated_at"
>;
export type ProjectRow = Project & { brands: { name: string } | null };
export type ProjectStatus = Database["public"]["Enums"]["project_status"];
export type ProjectInsert = Omit<
  Tables["projects"]["Insert"],
  "id" | "slug" | "created_at" | "updated_at" | "stage"
>;
export type ProjectPatch = Omit<
  Tables["projects"]["Update"],
  "id" | "brand_id" | "service_key" | "created_at" | "updated_at"
>;
export type ProjectInternal = Functions["admin_project_internal"]["Returns"][number];

export type Deliverable = Tables["deliverables"]["Row"];
export type DeliverableFile = Tables["deliverable_files"]["Row"];
export type DeliverableWithFiles = Deliverable & { deliverable_files: DeliverableFile[] };
export type DeliverableInsert = Omit<
  Tables["deliverables"]["Insert"],
  "id" | "created_at" | "updated_at" | "current_version"
>;
export type DeliverablePatch = Omit<
  Tables["deliverables"]["Update"],
  "id" | "project_id" | "created_at" | "updated_at"
>;

export type BrandFile = {
  id: string;
  version: number;
  kind: string;
  storage_path: string | null;
  external_url: string | null;
  mime: string | null;
  created_at: string;
};
type BrandRow = Functions["brand_deliverables"]["Returns"][number];
/** Generated RPC types mark every column non-null; these can be null. */
type NullableBrandColumns =
  | "platform"
  | "scheduled_for"
  | "caption"
  | "due_date"
  | "published_url"
  | "published_at"
  | "brand_feedback"
  | "reviewed_at";
export type BrandDeliverable = Omit<BrandRow, "files" | NullableBrandColumns> & {
  [K in NullableBrandColumns]: BrandRow[K] | null;
} & { files: BrandFile[] };

export const PROJECT_STATUSES = ["draft", "active", "on_hold", "completed", "cancelled"] as const;
export const DELIVERABLE_STATUSES = [
  "pending",
  "submitted",
  "in_review",
  "changes_requested",
  "approved_internal",
  "sent_to_brand",
  "approved_brand",
  "published",
  "cancelled",
] as const;
export type DeliverableStatus = (typeof DELIVERABLE_STATUSES)[number];
export const DELIVERABLE_KINDS = [
  "reel",
  "story_set",
  "post",
  "ugc_video",
  "static_design",
  "carousel",
  "caption",
  "page",
  "milestone",
  "other",
] as const;
export const FILE_KINDS = ["draft", "final", "preview_watermarked", "thumbnail"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
/** What a brand may see of a deliverable once it is sent. */
export const BRAND_FILE_KINDS: FileKind[] = ["preview_watermarked", "final"];

export type ProjectFilters = {
  services: ServiceKey[] | "all";
  brandId: string | "all";
  status: ProjectStatus | "all";
  stage: string | "all";
};

const COLUMNS =
  "id, brand_id, service_key, title, slug, status, stage, start_date, due_date, owner_id, brief, visible_to_brand, archived_at, created_at, updated_at";

export const projectKeys = {
  all: ["projects"] as const,
  list: (filters: ProjectFilters) => ["projects", filters] as const,
  channels: (userId: string) => ["projects", "channels", userId] as const,
  detail: (id: string) => ["project", id] as const,
  internal: (id: string) => ["project", id, "internal"] as const,
  stages: (service: ServiceKey) => ["project-stages", service] as const,
  deliverables: (projectId: string) => ["deliverables", projectId] as const,
  brandDeliverables: (projectId: string | null) =>
    ["brand-deliverables", projectId ?? "all"] as const,
  fileUrl: (path: string, download?: string) => ["file-url", path, download ?? ""] as const,
};

// Projects ------------------------------------------------------------------------------------------

async function fetchProjects({ services, brandId, status, stage }: ProjectFilters) {
  let q = supabase
    .from("projects")
    .select(`${COLUMNS}, brands(name)`)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (services !== "all") q = q.in("service_key", services);
  if (brandId !== "all") q = q.eq("brand_id", brandId);
  if (status !== "all") q = q.eq("status", status);
  if (stage !== "all") q = q.eq("stage", stage);
  const { data, error } = await q;
  if (error) throw error;
  return data as ProjectRow[];
}

export const useProjects = (filters: ProjectFilters) =>
  useQuery({ queryKey: projectKeys.list(filters), queryFn: () => fetchProjects(filters) });

export const useProject = (id: string) =>
  useQuery({
    queryKey: projectKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select(`${COLUMNS}, brands(name)`)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as ProjectRow | null;
    },
  });

export const useProjectInternal = (id: string) =>
  useQuery({
    queryKey: projectKeys.internal(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_project_internal", { p_project: id });
      if (error) throw error;
      return data[0] ?? null;
    },
  });

/** Admin: owner's display name (brands cannot read admin profiles). */
export const useOwnerName = (ownerId: string | null) =>
  useQuery({
    queryKey: ["profile-name", ownerId ?? ""],
    enabled: Boolean(ownerId),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", ownerId as string)
        .maybeSingle();
      if (error) throw error;
      return data?.full_name ?? null;
    },
  });

const fetchStages = async (service: ServiceKey) => {
  const { data, error } = await supabase.rpc("project_stages", { p_service: service });
  if (error) throw error;
  return data;
};

export const useProjectStages = (service: ServiceKey | undefined) =>
  useQuery({
    queryKey: projectKeys.stages(service ?? "influencer"),
    queryFn: () => fetchStages(service as ServiceKey),
    enabled: Boolean(service),
    staleTime: Infinity,
  });

/** Stage lists for every service in `services` (cached forever: they only change by migration). */
export function useStageMap(services: ServiceKey[]) {
  const unique = [...new Set(services)];
  return useQueries({
    queries: unique.map((service) => ({
      queryKey: projectKeys.stages(service),
      queryFn: () => fetchStages(service),
      staleTime: Infinity,
    })),
    combine: (results) =>
      Object.fromEntries(unique.map((s, i) => [s, results[i].data])) as Partial<
        Record<ServiceKey, string[]>
      >,
  });
}

/** 0–100: how far the current stage is through the service's stages. */
export function stageProgress(stages: string[] | undefined, stage: string) {
  if (!stages?.length) return 0;
  return ((stages.indexOf(stage) + 1) / stages.length) * 100;
}

export function useCreateProject() {
  const client = useQueryClient();
  const me = useMe().data;
  return useMutation({
    mutationFn: async (values: ProjectInsert) => {
      const { data, error } = await supabase
        .from("projects")
        // slug and stage are filled in by the database trigger (prepare_project).
        .insert({ owner_id: me?.id ?? null, ...values } as Tables["projects"]["Insert"])
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

export function useUpdateProject(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (patch: ProjectPatch) => {
      const { error } = await supabase.from("projects").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, patch) => {
      client.invalidateQueries({ queryKey: projectKeys.all });
      client.invalidateQueries({ queryKey: projectKeys.detail(id), exact: true });
      if (
        "internal_notes" in patch ||
        "budget_creator_fees" in patch ||
        "agency_fee_pct" in patch ||
        "agency_fee_min" in patch
      )
        client.invalidateQueries({ queryKey: projectKeys.internal(id) });
    },
  });
}

/** Sidebar "# slug" list: active projects the caller can see (RLS limits brands to their own). */
export function useChannelProjects() {
  const me = useMe().data;
  const enabled = (me?.role === "admin" || me?.role === "brand") && me.status === "active";
  return useQuery({
    queryKey: projectKeys.channels(me?.id ?? ""),
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id, slug")
        .eq("status", "active")
        .is("archived_at", null)
        .order("updated_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return data;
    },
  });
}

// Deliverables (admin) ------------------------------------------------------------------------------

export const useDeliverables = (projectId: string) =>
  useQuery({
    queryKey: projectKeys.deliverables(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("deliverables")
        .select("*, deliverable_files(*)")
        .eq("project_id", projectId)
        .order("scheduled_for", { ascending: true, nullsFirst: false })
        .order("created_at")
        .order("version", { referencedTable: "deliverable_files", ascending: false });
      if (error) throw error;
      return data as DeliverableWithFiles[];
    },
  });

export function useCreateDeliverable(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: Omit<DeliverableInsert, "project_id">) => {
      const { error } = await supabase
        .from("deliverables")
        .insert({ ...values, project_id: projectId });
      if (error) throw error;
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
  });
}

export function useUpdateDeliverable(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: DeliverablePatch }) => {
      const { error } = await supabase.from("deliverables").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
  });
}

export type FileUploadError = "type" | "size" | "failed";

type AddFileInput = {
  deliverableId: string;
  version: number;
  kind: FileKind;
  note?: string;
} & ({ source: "upload"; file: File } | { source: "link"; url: string; name?: string });

/**
 * Adds one file version: a Drive link, or an image/PDF uploaded to the private bucket.
 * The type comes from the file's bytes; "preview_watermarked" images are watermarked first.
 */
export function useAddFile(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddFileInput) => {
      const row = {
        deliverable_id: input.deliverableId,
        version: input.version,
        kind: input.kind,
        note: input.note?.trim() || null,
      };
      if (input.source === "link") {
        const { error } = await supabase.from("deliverable_files").insert({
          ...row,
          external_url: input.url,
          file_name: input.name ? sanitizeFileName(input.name) : null,
        });
        if (error) throw error;
        return;
      }
      if (input.file.size > MAX_FILE_BYTES) throw new Error("size");
      let mime = await readMime(input.file);
      if (!mime) throw new Error("type");
      let body: Blob = input.file;
      let fileName = sanitizeFileName(input.file.name);
      if (input.kind === "preview_watermarked" && mime !== "application/pdf") {
        body = await watermarkImage(input.file);
        mime = "image/jpeg";
        fileName = `${fileName.replace(/\.[^.]*$/, "")}-preview.jpg`.slice(-120);
        if (body.size > MAX_FILE_BYTES) throw new Error("size");
      } else if (mime !== "application/pdf") {
        // Finals reach brands: drop EXIF / GPS / camera data that could point to the creator.
        body = await stripImageMetadata(input.file, mime);
        if (body.size > MAX_FILE_BYTES) throw new Error("size");
      }
      const path = `${projectId}/${input.deliverableId}/${input.version}-${crypto.randomUUID()}.${FILE_TYPES[mime]}`;
      const bucket = supabase.storage.from("deliverables");
      const upload = await bucket.upload(path, body, { contentType: mime, upsert: false });
      if (upload.error) throw upload.error;
      const { error } = await supabase
        .from("deliverable_files")
        .insert({ ...row, storage_path: path, mime, size_bytes: body.size, file_name: fileName });
      if (error) {
        await bucket.remove([path]);
        throw error;
      }
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
  });
}

export function useDeleteFile(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (file: DeliverableFile) => {
      const { error } = await supabase.from("deliverable_files").delete().eq("id", file.id);
      if (error) throw error;
      if (file.storage_path) await supabase.storage.from("deliverables").remove([file.storage_path]);
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
  });
}

/** Signed URLs expire after 10 minutes; the cache refreshes them before that. */
const SIGNED_URL_SECONDS = 600;

export const useFileUrl = (path: string | null, download?: string) =>
  useQuery({
    queryKey: projectKeys.fileUrl(path ?? "", download),
    enabled: Boolean(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("deliverables")
        .createSignedUrl(path as string, SIGNED_URL_SECONDS, download ? { download } : undefined);
      if (error) throw error;
      return data.signedUrl;
    },
  });

// Brand ----------------------------------------------------------------------------------------------

export const useBrandDeliverables = (projectId: string | null) =>
  useQuery({
    queryKey: projectKeys.brandDeliverables(projectId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "brand_deliverables",
        projectId ? { p_project: projectId } : {},
      );
      if (error) throw error;
      return data as unknown as BrandDeliverable[];
    },
  });

export type ReviewDecision = "approved_brand" | "changes_requested";

/** Approve / request changes, shown at once (optimistic) and rolled back on error. */
export function useReviewDeliverable(projectId: string | null) {
  const client = useQueryClient();
  const key = projectKeys.brandDeliverables(projectId);
  return useMutation({
    mutationFn: async (v: { id: string; decision: ReviewDecision; feedback?: string }) => {
      const { error } = await supabase.rpc("brand_review_deliverable", {
        p_deliverable: v.id,
        p_decision: v.decision,
        p_feedback: v.feedback?.trim() || undefined,
      });
      if (error) throw error;
    },
    onMutate: async (v) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<BrandDeliverable[]>(key);
      client.setQueryData<BrandDeliverable[]>(key, (rows) =>
        rows?.map((d) =>
          d.id === v.id
            ? { ...d, status: v.decision, brand_feedback: v.feedback?.trim() || null }
            : d,
        ),
      );
      return { previous };
    },
    onError: (_e, _v, context) => client.setQueryData(key, context?.previous),
    onSettled: () => client.invalidateQueries({ queryKey: ["brand-deliverables"] }),
  });
}
