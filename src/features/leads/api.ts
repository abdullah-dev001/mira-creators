import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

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
export const APPLICATION_STATUSES: ApplicationStatus[] = ["new", "reviewing", "accepted", "rejected"];

/** Admin edits only these columns (the database grants nothing else). */
export type LeadPatch = Pick<Tables["leads"]["Update"], "status" | "next_follow_up" | "notes">;
export type ApplicationPatch = { status?: ApplicationStatus; notes?: string | null };

const LIST_LIMIT = 200;

export const leadKeys = {
  all: ["leads"] as const,
  list: (status: LeadStatus | "all") => ["leads", "list", status] as const,
};

export const applicationKeys = {
  all: ["creator-applications"] as const,
  list: (status: ApplicationStatus | "all") => ["creator-applications", "list", status] as const,
};

async function fetchLeads(status: LeadStatus | "all") {
  let q = supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (status !== "all") q = q.eq("status", status);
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

export const useLeads = (status: LeadStatus | "all") =>
  useQuery({ queryKey: leadKeys.list(status), queryFn: () => fetchLeads(status) });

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
