import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import type { ServiceKey } from "@/features/services/api";
import type { Database } from "@/lib/database.types";
import { keysetFilter, PAGE_SIZE, pageParams, patchPages, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import {
  FILE_TYPES,
  MAX_FILE_BYTES,
  readMime,
  sanitizeFileName,
  stripImageMetadata,
  stripPdf,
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
type BrandRow = Functions["brand_deliverables_page"]["Returns"][number];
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
  /** Only projects with deliverables past their due date (admin Today link). */
  overdue?: boolean;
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
  brandDeliverables: (filters: BrandDeliverableFilters) => ["brand-deliverables", filters] as const,
  reviewCounts: ["brand-deliverables", "counts"] as const,
  fileUrl: (path: string, download?: string) => ["file-url", path, download ?? ""] as const,
};

// Projects ------------------------------------------------------------------------------------------

type ProjectCursor = { updated_at: string; id: string };

/** Last updated first; every filter runs in the database. */
async function fetchProjects(
  { services, brandId, status, stage, overdue }: ProjectFilters,
  cursor: ProjectCursor | null,
  limit = PAGE_SIZE,
) {
  let overdueIds: string[] | null = null;
  if (overdue) {
    // At most 100 ids, computed in the database with the same rule as admin Today.
    const { data, error } = await supabase.rpc("admin_overdue_project_ids");
    if (error) throw error;
    overdueIds = (data ?? []) as string[];
    if (overdueIds.length === 0)
      return toPage([] as ProjectRow[], limit, (r) => ({ updated_at: r.updated_at, id: r.id }));
  }
  let q = supabase
    .from("projects")
    .select(`${COLUMNS}, brands(name)`)
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (cursor) {
    q = q.or(
      keysetFilter([
        { column: "updated_at", value: cursor.updated_at, ascending: false },
        { column: "id", value: cursor.id, ascending: false },
      ]),
    );
  }
  if (services !== "all") q = q.in("service_key", services);
  if (brandId !== "all") q = q.eq("brand_id", brandId);
  if (status !== "all") q = q.eq("status", status);
  if (stage !== "all") q = q.eq("stage", stage);
  if (overdueIds) q = q.in("id", overdueIds);
  const { data, error } = await q;
  if (error) throw error;
  return toPage(data as ProjectRow[], limit, (r) => ({ updated_at: r.updated_at, id: r.id }));
}

export const useProjects = (filters: ProjectFilters) =>
  useInfiniteQuery({
    queryKey: projectKeys.list(filters),
    queryFn: ({ pageParam }) => fetchProjects(filters, pageParam as ProjectCursor | null),
    ...pageParams,
  });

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

type DeliverableCursor = { list_at: string; created_at: string; id: string };

/** Scheduled first (list_at = scheduled_for, or "infinity" when unscheduled), then created. */
export const useDeliverables = (projectId: string) =>
  useInfiniteQuery({
    queryKey: projectKeys.deliverables(projectId),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as DeliverableCursor | null;
      let q = supabase
        .from("deliverables")
        .select("*, deliverable_files(*)")
        .eq("project_id", projectId)
        .order("list_at")
        .order("created_at")
        .order("id")
        .order("version", { referencedTable: "deliverable_files", ascending: false })
        .limit(PAGE_SIZE);
      if (cursor) {
        q = q.or(
          keysetFilter([
            { column: "list_at", value: cursor.list_at, ascending: true },
            { column: "created_at", value: cursor.created_at, ascending: true },
            { column: "id", value: cursor.id, ascending: true },
          ]),
        );
      }
      const { data, error } = await q;
      if (error) throw error;
      return toPage(data as DeliverableWithFiles[], PAGE_SIZE, (r) => ({
        list_at: r.list_at ?? "infinity",
        created_at: r.created_at,
        id: r.id,
      }));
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
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
  });
}

export function useUpdateDeliverable(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: DeliverablePatch }) => {
      const { error } = await supabase.from("deliverables").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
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
      let body: Blob;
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
      } else {
        // PDFs too: no author / creator / title / XMP (a brand may download it).
        body = await stripPdf(input.file);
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
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
  });
}

export function useDeleteFile(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (file: DeliverableFile) => {
      const { error } = await supabase.from("deliverable_files").delete().eq("id", file.id);
      if (error) throw error;
      if (file.storage_path)
        await supabase.storage.from("deliverables").remove([file.storage_path]);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) }),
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

export type BrandDeliverableFilters = {
  project?: string | null;
  statuses?: DeliverableStatus[];
  platform?: string;
  kind?: string;
};
type BrandCursor = { at: string; id: string };

/** Pages of what the brand may see (brand_deliverables_page); filters run in the database. */
export const useBrandDeliverables = (filters: BrandDeliverableFilters) =>
  useInfiniteQuery({
    queryKey: projectKeys.brandDeliverables(filters),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("brand_deliverables_page", {
        p_project: filters.project || undefined,
        p_statuses: filters.statuses,
        p_platform: (filters.platform || undefined) as BrandRow["platform"] | undefined,
        p_kind: filters.kind || undefined,
        p_cursor: (pageParam as BrandCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      const rows = data as unknown as (BrandDeliverable & { sort_at: string })[];
      return toPage(rows, PAGE_SIZE, (r) => ({ at: r.sort_at, id: r.id }));
    },
  });

/** Per project: drafts waiting for the brand + approved content (tab counts, Home, filters). */
export const useBrandReviewCounts = () =>
  useQuery({
    queryKey: projectKeys.reviewCounts,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("brand_review_counts");
      if (error) throw error;
      return data;
    },
  });

export type ReviewDecision = "approved_brand" | "changes_requested";

/** Approve / request changes, shown at once (optimistic) and rolled back on error. */
export function useReviewDeliverable() {
  const client = useQueryClient();
  const key = ["brand-deliverables"];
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
      const rollback = patchPages<BrandDeliverable>(client, key, (d) =>
        d.id === v.id
          ? { ...d, status: v.decision, brand_feedback: v.feedback?.trim() || d.brand_feedback }
          : d,
      );
      return { rollback };
    },
    onError: (_e, _v, context) => context?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** Admin: creator names / handles of this project found (whole word) in brand-facing text. */
export async function fetchIdentityHits(projectId: string, texts: string[]) {
  const { data, error } = await supabase.rpc("admin_identity_hits", {
    p_project: projectId,
    p_texts: texts,
  });
  if (error) throw error;
  return data ?? [];
}
