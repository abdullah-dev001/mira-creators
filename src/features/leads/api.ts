import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import { brandKeys } from "@/features/brands/api";
import { creatorKeys } from "@/features/creators/api";

type Tables = Database["public"]["Tables"];
export type Lead = Tables["leads"]["Row"];
export type LeadStatus = Database["public"]["Enums"]["lead_status"];
export type CreatorApplication = Tables["creator_applications"]["Row"];
export type ApplicationStatus = "new" | "reviewing" | "accepted" | "rejected";

export const LEAD_STATUSES: LeadStatus[] = [
  "new",
  "contacted",
  "demo_booked",
  "proposal_sent",
  "won",
  "lost",
];
export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "new",
  "reviewing",
  "accepted",
  "rejected",
];

/** Admin edits only these columns (the database grants nothing else). */
export type LeadPatch = Pick<Tables["leads"]["Update"], "status" | "next_follow_up" | "notes">;
export type ApplicationPatch = { status?: ApplicationStatus; notes?: string | null };

const LIST_LIMIT = 200;

export type LeadFilters = { status: LeadStatus | "all"; source: string; service: string };

export const leadKeys = {
  all: ["leads"] as const,
  list: (filters: LeadFilters) => ["leads", filters] as const,
};

export const applicationKeys = {
  all: ["creator-applications"] as const,
  list: (status: ApplicationStatus | "all") => ["creator-applications", "list", status] as const,
};

async function fetchLeads({ status, source, service }: LeadFilters) {
  let q = supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (status !== "all") q = q.eq("status", status);
  if (source) q = q.eq("source", source);
  if (service) q = q.eq("service_key", service as NonNullable<Lead["service_key"]>);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

async function fetchApplications(status: ApplicationStatus | "all") {
  let q = supabase
    .from("creator_applications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export const useLeads = (filters: LeadFilters) =>
  useQuery({ queryKey: leadKeys.list(filters), queryFn: () => fetchLeads(filters) });

export const useApplications = (status: ApplicationStatus | "all") =>
  useQuery({ queryKey: applicationKeys.list(status), queryFn: () => fetchApplications(status) });

/** Patches one row in every cached list under `prefix`; returns a rollback. */
function patchCachedRows<Row extends { id: string }>(
  client: ReturnType<typeof useQueryClient>,
  prefix: QueryKey,
  id: string,
  patch: Partial<Row>,
) {
  const before = client.getQueriesData<Row[]>({ queryKey: prefix });
  client.setQueriesData<Row[]>({ queryKey: prefix }, (rows) =>
    rows?.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  );
  return () => before.forEach(([key, rows]) => client.setQueryData(key, rows));
}

export function useUpdateLead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: LeadPatch }) => {
      const { error } = await supabase.from("leads").update(patch).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, patch }) => {
      await client.cancelQueries({ queryKey: leadKeys.all });
      return { rollback: patchCachedRows<Lead>(client, leadKeys.all, id, patch as Partial<Lead>) };
    },
    onError: (_err, _vars, ctx) => ctx?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: leadKeys.all }),
  });
}

export function useUpdateApplication() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: ApplicationPatch }) => {
      const { error } = await supabase.from("creator_applications").update(patch).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, patch }) => {
      await client.cancelQueries({ queryKey: applicationKeys.all });
      return {
        rollback: patchCachedRows<CreatorApplication>(client, applicationKeys.all, id, patch),
      };
    },
    onError: (_err, _vars, ctx) => ctx?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: applicationKeys.all }),
  });
}

/** Admin: creates a brand from the lead and links it (lead.brand_id). Returns the brand id. */
export function useConvertLeadToBrand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (leadId: string) => {
      const { data, error } = await supabase.rpc("admin_convert_lead_to_brand", { p_lead: leadId });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: leadKeys.all });
      client.invalidateQueries({ queryKey: brandKeys.all });
    },
  });
}

/** Admin: creates creator + creator_private from the application (no login). Returns the creator id. */
export function useAcceptApplication() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, city }: { id: string; city: string | null }) => {
      const { data, error } = await supabase.rpc("admin_accept_application", {
        p_application: id,
        p_city: city ?? undefined,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: applicationKeys.all });
      client.invalidateQueries({ queryKey: creatorKeys.all });
    },
  });
}
