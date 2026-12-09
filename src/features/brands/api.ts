import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { keysetFilter, PAGE_SIZE, pageParams, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import { useMe } from "@/features/auth/api";

type Tables = Database["public"]["Tables"];
/** notes_internal is not selectable from the client; it comes from admin_brand_notes(). */
export type Brand = Omit<Tables["brands"]["Row"], "notes_internal">;
export type BrandInsert = Omit<Tables["brands"]["Insert"], "id" | "created_at" | "updated_at">;
export type BrandPatch = Omit<Tables["brands"]["Update"], "id" | "created_at" | "updated_at">;
export type BrandMember = Database["public"]["Functions"]["admin_brand_members"]["Returns"][number];

export const BRAND_STATUSES = ["lead", "active", "paused", "ended"] as const;
export type BrandStatus = (typeof BRAND_STATUSES)[number];
export const INDUSTRIES = ["lawn", "pret", "skincare", "other"] as const;

const COLUMNS =
  "id, name, slug, logo_url, industry, city, website, instagram_url, status, created_at, updated_at";

export type BrandListRow = Brand & { brand_services: { service_key: string; status: string }[] };

export type BrandFilters = { status: BrandStatus | "all"; search: string };

export const brandKeys = {
  all: ["brands"] as const,
  list: (filters: BrandFilters) => ["brands", filters] as const,
  options: () => ["brands", "options"] as const,
  detail: (id: string) => ["brand", id] as const,
  notes: (id: string) => ["brand", id, "notes"] as const,
  members: (id: string) => ["brand", id, "members"] as const,
  mine: (userId: string) => ["brand", "mine", userId] as const,
};

type BrandCursor = { name: string; id: string };

/** Sorted by name; search (name or city) and status run in the database. */
async function fetchBrands({ status, search }: BrandFilters, cursor: BrandCursor | null) {
  let q = supabase
    .from("brands")
    .select(`${COLUMNS}, brand_services(service_key, status)`)
    .order("name")
    .order("id")
    .limit(PAGE_SIZE);
  if (status !== "all") q = q.eq("status", status);
  const term = search.trim().replace(/[%_,()"\\]/g, " ").trim();
  const searchOr = term ? `name.ilike.%${term}%,city.ilike.%${term}%` : "";
  const keyset = cursor
    ? keysetFilter([
        { column: "name", value: cursor.name, ascending: true },
        { column: "id", value: cursor.id, ascending: true },
      ])
    : "";
  // One `or` param: both conditions must hold, so wrap them in and(or(…),or(…)).
  if (searchOr && keyset) q = q.or(`and(or(${searchOr}),or(${keyset}))`);
  else if (searchOr || keyset) q = q.or(searchOr || keyset);
  const { data, error } = await q;
  if (error) throw error;
  return toPage(data as BrandListRow[], PAGE_SIZE, (r) => ({ name: r.name, id: r.id }));
}

async function fetchBrand(id: string) {
  const { data, error } = await supabase.from("brands").select(COLUMNS).eq("id", id).single();
  if (error) throw error;
  return data as Brand;
}

export const useBrands = (filters: BrandFilters) =>
  useInfiniteQuery({
    queryKey: brandKeys.list(filters),
    queryFn: ({ pageParam }) => fetchBrands(filters, pageParam as BrandCursor | null),
    ...pageParams,
  });

/** Rows per page in searchable pickers. */
export const PICKER_SIZE = 20;

export type BrandOption = Pick<Brand, "id" | "name" | "status" | "city">;

/** Searchable brand picker: name/city ilike in the database, keyset on (name, id), 20 a page. */
export const useBrandPicker = (search: string, opts: { hideEnded?: boolean } = {}) =>
  useInfiniteQuery({
    queryKey: [...brandKeys.options(), search.trim(), Boolean(opts.hideEnded)] as const,
    staleTime: 60_000,
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as BrandCursor | null;
      let q = supabase
        .from("brands")
        .select("id, name, status, city")
        .order("name")
        .order("id")
        .limit(PICKER_SIZE);
      if (opts.hideEnded) q = q.neq("status", "ended");
      const term = search.trim().replace(/[%_,()"\\]/g, " ").trim();
      const searchOr = term ? `name.ilike.%${term}%,city.ilike.%${term}%` : "";
      const keyset = cursor
        ? keysetFilter([
            { column: "name", value: cursor.name, ascending: true },
            { column: "id", value: cursor.id, ascending: true },
          ])
        : "";
      if (searchOr && keyset) q = q.or(`and(or(${searchOr}),or(${keyset}))`);
      else if (searchOr || keyset) q = q.or(searchOr || keyset);
      const { data, error } = await q;
      if (error) throw error;
      return toPage(data as BrandOption[], PICKER_SIZE, (r) => ({ name: r.name, id: r.id }));
    },
  });

export const useBrand = (id: string | null) =>
  useQuery({
    queryKey: brandKeys.detail(id ?? ""),
    queryFn: () => fetchBrand(id as string),
    enabled: Boolean(id),
  });

export const useBrandNotes = (id: string) =>
  useQuery({
    queryKey: brandKeys.notes(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_brand_notes", { p_brand: id });
      if (error) throw error;
      return data ?? "";
    },
  });

export const useBrandMembers = (id: string) =>
  useQuery({
    queryKey: brandKeys.members(id),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_brand_members", { p_brand: id });
      if (error) throw error;
      return data;
    },
  });

/** Admin: the newest lead linked to this brand, to prefill "Add member". */
export const useBrandLead = (id: string) =>
  useQuery({
    queryKey: [...brandKeys.detail(id), "lead"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leads")
        .select("name, email")
        .eq("brand_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export function useCreateBrand() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (values: BrandInsert) => {
      const { data, error } = await supabase.from("brands").insert(values).select(COLUMNS).single();
      if (error) throw error;
      return data as Brand;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: brandKeys.all }),
  });
}

export function useUpdateBrand(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (patch: BrandPatch) => {
      const { error } = await supabase.from("brands").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, patch) => {
      client.invalidateQueries({ queryKey: brandKeys.all });
      client.invalidateQueries({ queryKey: brandKeys.detail(id), exact: true });
      if ("notes_internal" in patch) client.invalidateQueries({ queryKey: brandKeys.notes(id) });
    },
  });
}

/** Uploads to the public brand-logos bucket (admin only) and saves the URL on the brand. */
export function useUploadBrandLogo(id: string) {
  const update = useUpdateBrand(id);
  return useMutation({
    mutationFn: async (file: File) => {
      const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[file.type];
      if (!ext) throw new Error("type");
      const path = `${id}/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("brand-logos")
        .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      const url = supabase.storage.from("brand-logos").getPublicUrl(path).data.publicUrl;
      await update.mutateAsync({ logo_url: url });
    },
  });
}

/** The signed-in brand member's brand name (RLS returns only their own brand). */
export function useMyBrandName() {
  const me = useMe().data;
  const userId = me?.id ?? "";
  return useQuery({
    queryKey: brandKeys.mine(userId),
    enabled: me?.role === "brand" && me.status === "active",
    queryFn: async () => {
      const { data, error } = await supabase.from("brands").select("name").order("name").limit(1);
      if (error) throw error;
      return data[0]?.name ?? null;
    },
    staleTime: 5 * 60_000,
  });
}
