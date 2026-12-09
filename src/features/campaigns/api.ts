import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import { notificationKeys } from "@/features/notifications/api";
import { projectKeys } from "@/features/projects/api";
import { MAX_FILE_BYTES, readMime, watermarkSample } from "@/features/projects/files";
import type { Database } from "@/lib/database.types";
import { PAGE_SIZE, pageParams, patchPages, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import type { CcStatus } from "./format";
import type { CampaignCreatorValues } from "./schemas";

type Tables = Database["public"]["Tables"];
type Functions = Database["public"]["Functions"];

export type CampaignCreator = Tables["campaign_creators"]["Row"] & {
  creators: Pick<
    Tables["creators"]["Row"],
    "code" | "city" | "niches" | "tier" | "follower_range" | "engagement_rate"
  > | null;
  campaign_creator_samples: { id: string; storage_path: string; created_at: string }[];
};

type Nullable<T, K extends keyof T> = Omit<T, K> & { [P in K]: T[P] | null };
/** Generated RPC types mark every column non-null; these can be null. */
export type ShortlistCard = Nullable<
  Functions["brand_shortlist_page"]["Returns"][number],
  | "city"
  | "tier"
  | "follower_range"
  | "engagement_band"
  | "audience_women_pct"
  | "creator_fee"
  | "deliverables_summary"
  | "post_by"
>;
export type ShortlistProject = Functions["brand_shortlist_projects"]["Returns"][number];
export type MyCampaign = Nullable<
  Functions["my_campaigns_page"]["Returns"][number],
  | "brand_logo_url"
  | "creator_fee"
  | "deliverables_summary"
  | "post_by"
  | "promo_code"
  | "brief_override"
  | "invited_at"
  | "responded_at"
  | "next_draft_due"
>;
export type Decision = "approve" | "pass" | "undo";

export const campaignKeys = {
  creators: (projectId: string) => ["campaign-creators", projectId] as const,
  /** Prefix of every shortlist page query of a project. */
  shortlist: (projectId: string) => ["shortlist", projectId] as const,
  shortlistPage: (projectId: string, statuses: CcStatus[] | null) =>
    ["shortlist", projectId, statuses ?? "all"] as const,
  shortlistProjects: ["shortlist-projects"] as const,
  /** Prefix of every creator campaign query (lists, current, totals). */
  myCampaigns: ["my-campaigns"] as const,
  myCampaignList: (filter: MyCampaignFilter) => ["my-campaigns", "list", filter] as const,
  myCurrent: ["my-campaigns", "current"] as const,
  myTotals: ["my-campaigns", "totals"] as const,
  sampleUrl: (path: string) => ["sample-url", path] as const,
};

// Admin ---------------------------------------------------------------------------------------------

export const useCampaignCreators = (projectId: string) =>
  useQuery({
    queryKey: campaignKeys.creators(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("campaign_creators")
        .select(
          "*, creators(code, city, niches, tier, follower_range, engagement_rate), campaign_creator_samples(id, storage_path, created_at)",
        )
        .eq("project_id", projectId)
        .order("created_at")
        .order("created_at", { referencedTable: "campaign_creator_samples" });
      if (error) throw error;
      return data as CampaignCreator[];
    },
  });

/** After any status move: the rows, the project stage and (on contract) the deliverables. */
function useInvalidateCampaign(projectId: string) {
  const client = useQueryClient();
  return () => {
    client.invalidateQueries({ queryKey: campaignKeys.creators(projectId) });
    client.invalidateQueries({ queryKey: projectKeys.detail(projectId), exact: true });
    client.invalidateQueries({ queryKey: projectKeys.deliverables(projectId) });
  };
}

export function useAddCampaignCreators(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (rows: { creator_id: string; promo_code: string | null }[]) => {
      // Status, visibility and timestamps are set by the database (suggested, hidden).
      const { error } = await supabase
        .from("campaign_creators")
        .insert(rows.map((r) => ({ ...r, project_id: projectId })));
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKeys.creators(projectId) }),
  });
}

export function useUpdateCampaignCreator(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values }: { id: string; values: CampaignCreatorValues }) => {
      const { error } = await supabase.from("campaign_creators").update(values).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKeys.creators(projectId) }),
  });
}

/** Only suggested rows (never seen by the brand) can be removed; RLS refuses the rest. */
export function useRemoveCampaignCreator(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (row: CampaignCreator) => {
      const { data, error } = await supabase
        .from("campaign_creators")
        .delete()
        .eq("id", row.id)
        .select("id");
      if (error) throw error;
      if (!data.length) throw new Error("not removable");
      const paths = row.campaign_creator_samples.map((s) => s.storage_path);
      if (paths.length) await supabase.storage.from("creator-samples").remove(paths);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKeys.creators(projectId) }),
  });
}

export function useShareShortlist(projectId: string) {
  const invalidate = useInvalidateCampaign(projectId);
  return useMutation({
    mutationFn: async (ccIds: string[]) => {
      const { data, error } = await supabase.rpc("admin_share_shortlist", {
        p_project: projectId,
        p_cc_ids: ccIds,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useInviteApproved(projectId: string) {
  const invalidate = useInvalidateCampaign(projectId);
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("admin_invite_approved", {
        p_project: projectId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useMarkContracted(projectId: string) {
  const invalidate = useInvalidateCampaign(projectId);
  return useMutation({
    mutationFn: async ({ id, signedOn }: { id: string; signedOn: string }) => {
      const { data, error } = await supabase.rpc("admin_mark_contracted", {
        p_cc: id,
        p_signed_on: signedOn,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useSetCcStatus(projectId: string) {
  const invalidate = useInvalidateCampaign(projectId);
  return useMutation({
    mutationFn: async ({ id, to }: { id: string; to: CcStatus }) => {
      const { error } = await supabase.rpc("admin_set_cc_status", { p_cc: id, p_to: to });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/**
 * Sample for the brand: re-encoded in the browser (EXIF / GPS / camera data dropped), "Mira."
 * burned in, saved as {cc_id}/{random}.webp so neither the path nor the file name says who it is.
 */
export function useUploadSample(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ ccId, file }: { ccId: string; file: File }) => {
      if (file.size > MAX_FILE_BYTES) throw new Error("size");
      const mime = await readMime(file);
      if (!mime || mime === "application/pdf") throw new Error("type");
      const body = await watermarkSample(file);
      if (body.size > MAX_FILE_BYTES) throw new Error("size");
      const path = `${ccId}/${crypto.randomUUID()}.webp`;
      const bucket = supabase.storage.from("creator-samples");
      const upload = await bucket.upload(path, body, { contentType: "image/webp", upsert: false });
      if (upload.error) throw upload.error;
      const { error } = await supabase
        .from("campaign_creator_samples")
        .insert({ campaign_creator_id: ccId, storage_path: path });
      if (error) {
        await bucket.remove([path]);
        throw error;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKeys.creators(projectId) }),
  });
}

export function useDeleteSample(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (sample: { id: string; storage_path: string }) => {
      const { error } = await supabase
        .from("campaign_creator_samples")
        .delete()
        .eq("id", sample.id);
      if (error) throw error;
      await supabase.storage.from("creator-samples").remove([sample.storage_path]);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKeys.creators(projectId) }),
  });
}

/** Signed URLs last 10 minutes; the cache refreshes them before that. */
export const useSampleUrl = (path: string) =>
  useQuery({
    queryKey: campaignKeys.sampleUrl(path),
    staleTime: 8 * 60_000,
    gcTime: 9 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("creator-samples")
        .createSignedUrl(path, 600);
      if (error) throw error;
      return data.signedUrl;
    },
  });

// Brand ---------------------------------------------------------------------------------------------

const isActive = (role: string, me: ReturnType<typeof useMe>["data"]) =>
  me?.role === role && me.status === "active";

/** Projects with a shortlist + pending counts (Approvals page and its badge, every 60 s). */
export function useShortlistProjects() {
  const me = useMe().data;
  return useQuery({
    queryKey: campaignKeys.shortlistProjects,
    enabled: isActive("brand", me),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("brand_shortlist_projects");
      if (error) throw error;
      return data;
    },
  });
}

type ShortlistCursor = { code: string; id: string };

/** Pages of a project's shortlist by creator code; `statuses` filters in the database. */
export const useBrandShortlist = (projectId: string | null, statuses: CcStatus[] | null = null) =>
  useInfiniteQuery({
    queryKey: campaignKeys.shortlistPage(projectId ?? "", statuses),
    enabled: Boolean(projectId),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("brand_shortlist_page", {
        p_project: projectId as string,
        p_statuses: statuses ?? undefined,
        p_cursor: (pageParam as ShortlistCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data as ShortlistCard[], PAGE_SIZE, (r) => ({ code: r.code, id: r.cc_id }));
    },
  });

const DECIDED: Record<Decision, CcStatus> = {
  approve: "brand_approved",
  pass: "brand_passed",
  undo: "shortlisted",
};

/** Approve / pass / undo, shown at once and rolled back if the database refuses. */
export function useDecideCreator(projectId: string) {
  const client = useQueryClient();
  const key = campaignKeys.shortlist(projectId);
  return useMutation({
    mutationFn: async ({ ccId, decision }: { ccId: string; decision: Decision }) => {
      const { error } = await supabase.rpc("brand_decide_creator", {
        p_cc: ccId,
        p_decision: decision,
      });
      if (error) throw error;
    },
    onMutate: async ({ ccId, decision }) => {
      await client.cancelQueries({ queryKey: key });
      const rollback = patchPages<ShortlistCard>(client, key, (r) =>
        r.cc_id === ccId ? { ...r, status: DECIDED[decision] } : r,
      );
      return { rollback };
    },
    onError: (_e, _v, context) => context?.rollback(),
    onSettled: () => {
      client.invalidateQueries({ queryKey: key });
      client.invalidateQueries({ queryKey: campaignKeys.shortlistProjects });
      client.invalidateQueries({ queryKey: notificationKeys.badges });
    },
  });
}

// Creator -------------------------------------------------------------------------------------------

export type MyCampaignFilter = { statuses: CcStatus[] | null; cc?: string; limit?: number };
type CampaignCursor = { at: string; id: string };

async function fetchMyCampaigns(f: MyCampaignFilter, cursor: CampaignCursor | null) {
  const limit = f.limit ?? PAGE_SIZE;
  const { data, error } = await supabase.rpc("my_campaigns_page", {
    p_statuses: f.statuses ?? undefined,
    p_cc: f.cc,
    p_cursor: cursor ?? undefined,
    p_limit: limit,
  });
  if (error) throw error;
  return toPage(data as MyCampaign[], limit, (r) => ({ at: r.sort_at, id: r.cc_id }));
}

/** Pages of the creator's campaigns from the invite on (newest invite first). */
export function useMyCampaigns(filter: MyCampaignFilter) {
  const me = useMe().data;
  return useInfiniteQuery({
    queryKey: campaignKeys.myCampaignList(filter),
    enabled: isActive("creator", me),
    ...pageParams,
    queryFn: ({ pageParam }) => fetchMyCampaigns(filter, pageParam as CampaignCursor | null),
  });
}

/** One campaign of the creator (task page). */
export function useMyCampaign(ccId: string) {
  const me = useMe().data;
  return useQuery({
    queryKey: [...campaignKeys.myCampaigns, "one", ccId],
    enabled: isActive("creator", me) && Boolean(ccId),
    queryFn: async () => (await fetchMyCampaigns({ statuses: null, cc: ccId }, null)).rows[0] ?? null,
  });
}

/** The campaign Home shows first (changes needed, approved, earliest post date). */
export function useMyCurrentCampaign() {
  const me = useMe().data;
  return useQuery({
    queryKey: campaignKeys.myCurrent,
    enabled: isActive("creator", me),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_current_campaign");
      if (error) throw error;
      return ((data as MyCampaign[])[0] ?? null) as MyCampaign | null;
    },
  });
}

/** Invite badge + pending fees (refreshed every 60 s). */
export function useMyCampaignTotals() {
  const me = useMe().data;
  return useQuery({
    queryKey: campaignKeys.myTotals,
    enabled: isActive("creator", me),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_campaign_totals");
      if (error) throw error;
      return data[0] ?? { invited: 0, pending_count: 0, pending_fees: 0 };
    },
  });
}

export function useRespondInvite() {
  const client = useQueryClient();
  const key = campaignKeys.myCampaigns;
  return useMutation({
    mutationFn: async ({ ccId, answer }: { ccId: string; answer: "accept" | "decline" }) => {
      const { error } = await supabase.rpc("creator_respond_invite", {
        p_cc: ccId,
        p_decision: answer,
      });
      if (error) throw error;
    },
    onMutate: async ({ ccId, answer }) => {
      await client.cancelQueries({ queryKey: key });
      const status: CcStatus = answer === "accept" ? "accepted" : "declined";
      const rollback = patchPages<MyCampaign>(client, key, (r) =>
        r.cc_id === ccId ? { ...r, status } : r,
      );
      return { rollback };
    },
    onError: (_e, _v, context) => context?.rollback(),
    onSettled: () => {
      client.invalidateQueries({ queryKey: key });
      client.invalidateQueries({ queryKey: notificationKeys.badges });
    },
  });
}
