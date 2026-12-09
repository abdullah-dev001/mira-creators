import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { keysetFilter, PAGE_SIZE, pageParams, patchPages, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import { brandKeys } from "@/features/brands/api";
import { creatorKeys } from "@/features/creators/api";
import type { NewLeadValues } from "./schemas";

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

export type LeadFilters = { status: LeadStatus | "all"; source: string; service: string };

/** Lists are newest first; the cursor is the last row's (created_at, id). */
type Cursor = { created_at: string; id: string };
const cursorOf = (r: Cursor): Cursor => ({ created_at: r.created_at, id: r.id });
const after = (c: Cursor) =>
  keysetFilter([
    { column: "created_at", value: c.created_at, ascending: false },
    { column: "id", value: c.id, ascending: false },
  ]);

export const leadKeys = {
  all: ["leads"] as const,
  list: (filters: LeadFilters) => ["leads", filters] as const,
};

export const applicationKeys = {
  all: ["creator-applications"] as const,
  list: (status: ApplicationStatus | "all") => ["creator-applications", "list", status] as const,
};

async function fetchLeads({ status, source, service }: LeadFilters, cursor: Cursor | null) {
  let q = supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE);
  if (status !== "all") q = q.eq("status", status);
  if (source) q = q.eq("source", source);
  if (service) q = q.eq("service_key", service as NonNullable<Lead["service_key"]>);
  if (cursor) q = q.or(after(cursor));
  const { data, error } = await q;
  if (error) throw error;
  return toPage(data, PAGE_SIZE, cursorOf);
}

async function fetchApplications(status: ApplicationStatus | "all", cursor: Cursor | null) {
  let q = supabase
    .from("creator_applications")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE);
  if (status !== "all") q = q.eq("status", status);
  if (cursor) q = q.or(after(cursor));
  const { data, error } = await q;
  if (error) throw error;
  return toPage(data, PAGE_SIZE, cursorOf);
}

export const useLeads = (filters: LeadFilters) =>
  useInfiniteQuery({
    queryKey: leadKeys.list(filters),
    queryFn: ({ pageParam }) => fetchLeads(filters, pageParam as Cursor | null),
    ...pageParams,
  });

export const useApplications = (status: ApplicationStatus | "all") =>
  useInfiniteQuery({
    queryKey: applicationKeys.list(status),
    queryFn: ({ pageParam }) => fetchApplications(status, pageParam as Cursor | null),
    ...pageParams,
  });

/** Admin: a lead typed in by hand (WhatsApp / phone). Returns the new id. */
export function useCreateLead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: NewLeadValues) => {
      const { data, error } = await supabase.from("leads").insert(values).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: leadKeys.all }),
  });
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
      return { rollback: patchPages<Lead>(client, leadKeys.all, (r) =>
          r.id === id ? { ...r, ...(patch as Partial<Lead>) } : r,
        ), };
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
        rollback: patchPages<CreatorApplication>(client, applicationKeys.all, (r) =>
          r.id === id ? { ...r, ...patch } : r,
        ),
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
