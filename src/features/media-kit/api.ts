import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import type { KitValues, PrivateValues, ProfileKitValues } from "./schemas";

type Tables = Database["public"]["Tables"];
export type MyCreator = Pick<
  Tables["creators"]["Row"],
  | "id"
  | "code"
  | "city"
  | "niches"
  | "content_styles"
  | "platforms"
  | "tier"
  | "follower_range"
  | "engagement_rate"
  | "audience_women_pct"
  | "audience_top_cities"
>;
export type MyPrivate = Pick<
  Tables["creator_private"]["Row"],
  | "instagram_handle"
  | "tiktok_handle"
  | "youtube_url"
  | "phone"
  | "email"
  | "payout_method"
  | "payout_account"
  | "rate_card"
>;
export type MediaKit = Tables["media_kits"]["Row"];
type PublicRow = Database["public"]["Functions"]["public_media_kit"]["Returns"][number];
/** Everything in the public kit may be empty (fields the creator switched off). */
export type PublicKit = { [K in keyof PublicRow]: PublicRow[K] | null };

export const kitKeys = {
  creator: ["my-creator"] as const,
  private: ["my-creator-private"] as const,
  kit: ["my-media-kit"] as const,
  public: (token: string) => ["public-media-kit", token] as const,
};

const CREATOR_COLUMNS =
  "id, code, city, niches, content_styles, platforms, tier, follower_range, engagement_rate, audience_women_pct, audience_top_cities";

/** The signed-in creator's own row (RLS returns only that one). */
export const useMyCreator = () =>
  useQuery({
    queryKey: kitKeys.creator,
    queryFn: async () => {
      const { data, error } = await supabase.from("creators").select(CREATOR_COLUMNS).maybeSingle();
      if (error) throw error;
      return data as MyCreator | null;
    },
  });

export const useMyPrivate = () =>
  useQuery({
    queryKey: kitKeys.private,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("creator_private")
        .select(
          "instagram_handle, tiktok_handle, youtube_url, phone, email, payout_method, payout_account, rate_card",
        )
        .maybeSingle();
      if (error) throw error;
      return data as MyPrivate | null;
    },
  });

/** Only niches, content styles and city: the database refuses anything else (P04 trigger). */
export function useSaveProfileKit(creatorId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: ProfileKitValues) => {
      const { error } = await supabase.from("creators").update(v).eq("id", creatorId);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: kitKeys.creator }),
  });
}

/** Phone, email and payout details only (handles stay with Mira). */
export function useSavePrivate(creatorId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: PrivateValues) => {
      const { payout_title, payout_number, payout_bank, ...rest } = v;
      const account = Object.fromEntries(
        Object.entries({
          account_title: payout_title,
          account_number: payout_number,
          bank_name: payout_bank,
        }).filter(([, value]) => value),
      );
      const { error } = await supabase
        .from("creator_private")
        .update({ ...rest, payout_account: Object.keys(account).length ? account : null })
        .eq("creator_id", creatorId);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: kitKeys.private }),
  });
}

export const useMyMediaKit = () =>
  useQuery({
    queryKey: kitKeys.kit,
    queryFn: async () => {
      const { data, error } = await supabase.from("media_kits").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });

/** Saves the kit settings. The token is never sent: the database makes it. */
export function useSaveMediaKit(creatorId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: KitValues) => {
      // No upsert: ON CONFLICT DO UPDATE would also write creator_id, which is not granted
      // for UPDATE. Update the row if it exists, else insert it.
      const { data, error } = await supabase
        .from("media_kits")
        .update(v)
        .eq("creator_id", creatorId)
        .select("creator_id");
      if (error) throw error;
      if (data.length) return;
      const { error: insertError } = await supabase
        .from("media_kits")
        .insert({ creator_id: creatorId, ...v });
      if (insertError) throw insertError;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: kitKeys.kit }),
  });
}

/** New link: the old one stops working at once. */
export function useRotateKitToken() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("rotate_media_kit_token");
      if (error) throw error;
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: kitKeys.kit }),
  });
}

export const kitUrl = (token: string) => `${window.location.origin}/kit/${token}`;

/** Public page: anyone with the token, logged in or not. */
export const usePublicKit = (token: string) =>
  useQuery({
    queryKey: kitKeys.public(token),
    enabled: /^[0-9a-f]{48}$/.test(token),
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_media_kit", { p_token: token });
      if (error) throw error;
      return (data[0] as PublicKit | undefined) ?? null;
    },
  });
