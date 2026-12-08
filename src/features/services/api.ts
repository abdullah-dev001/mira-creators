import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import { brandKeys } from "@/features/brands/api";
import { leadKeys } from "@/features/leads/api";

type Tables = Database["public"]["Tables"];
export type Service = Tables["services"]["Row"];
export type ServiceKey = Database["public"]["Enums"]["service_key"];
export type BrandService = Tables["brand_services"]["Row"];
export type ServiceTeaser = Tables["service_teasers"]["Row"];
export const BRAND_SERVICE_STATUSES = ["active", "paused", "ended"] as const;
export type BrandServiceStatus = (typeof BRAND_SERVICE_STATUSES)[number];

export const serviceKeys = {
  catalog: ["services"] as const,
  brand: (brandId: string) => ["brand-services", brandId] as const,
  mine: ["brand-services", "mine"] as const,
  requested: ["brand-services", "requested"] as const,
};

export const useServices = () =>
  useQuery({
    queryKey: serviceKeys.catalog,
    staleTime: 24 * 60 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").order("sort");
      if (error) throw error;
      return data;
    },
  });

async function fetchBrandServices(brandId?: string) {
  // RLS limits a brand member to their own brand; admin passes brandId.
  let s = supabase.from("brand_services").select("*");
  let t = supabase.from("service_teasers").select("*");
  if (brandId) {
    s = s.eq("brand_id", brandId);
    t = t.eq("brand_id", brandId);
  }
  const [services, teasers] = await Promise.all([s, t]);
  if (services.error) throw services.error;
  if (teasers.error) throw teasers.error;
  return { services: services.data, teasers: teasers.data };
}

/** The signed-in brand's services and teasers. */
export const useMyServices = () =>
  useQuery({ queryKey: serviceKeys.mine, queryFn: () => fetchBrandServices() });

/** Admin: one brand's services and teasers. */
export const useBrandServices = (brandId: string) =>
  useQuery({ queryKey: serviceKeys.brand(brandId), queryFn: () => fetchBrandServices(brandId) });

/** Services the signed-in brand has an open lead for (keys only). */
export const useRequestedServices = () =>
  useQuery({
    queryKey: serviceKeys.requested,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_requested_services");
      if (error) throw error;
      return data;
    },
  });

export type DemoResult = "ok" | "already";

export function useRequestDemo() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ service, message }: { service: ServiceKey; message: string }) => {
      const { error } = await supabase.rpc("request_service_demo", {
        p_service: service,
        p_message: message.trim() || undefined,
      });
      if (error?.code === "23505") return "already" as DemoResult;
      if (error) throw error;
      return "ok" as DemoResult;
    },
    // "ok" and "already" both mean an open lead exists: show it at once, then confirm.
    onSuccess: async (_result, { service }) => {
      await client.cancelQueries({ queryKey: serviceKeys.requested });
      client.setQueryData<ServiceKey[]>(serviceKeys.requested, (keys = []) =>
        keys.includes(service) ? keys : [...keys, service],
      );
      client.invalidateQueries({ queryKey: serviceKeys.requested });
    },
  });
}

export function useSetBrandService(brandId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      service,
      status,
    }: {
      service: ServiceKey;
      status: BrandServiceStatus;
    }) => {
      const today = new Date().toISOString().slice(0, 10);
      const { error } = await supabase.from("brand_services").upsert(
        {
          brand_id: brandId,
          service_key: service,
          status,
          ...(status === "active" ? { started_at: today, ended_at: null } : {}),
          ...(status === "ended" ? { ended_at: today } : {}),
        },
        { onConflict: "brand_id,service_key" },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: serviceKeys.brand(brandId) });
      client.invalidateQueries({ queryKey: brandKeys.all });
      // Activating a service marks its open lead as won (database trigger).
      client.invalidateQueries({ queryKey: leadKeys.all });
    },
  });
}

export function useSaveTeaser(brandId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (t: {
      service: ServiceKey;
      headline: string | null;
      body: string | null;
      is_visible: boolean;
    }) => {
      const { error } = await supabase.from("service_teasers").upsert(
        {
          brand_id: brandId,
          service_key: t.service,
          headline: t.headline,
          body: t.body,
          is_visible: t.is_visible,
        },
        { onConflict: "brand_id,service_key" },
      );
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: serviceKeys.brand(brandId) }),
  });
}
