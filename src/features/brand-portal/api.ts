import { useQuery } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

export type TeamMember = Database["public"]["Functions"]["brand_team"]["Returns"][number];

export const brandPortalKeys = {
  team: ["brand-team"] as const,
};

/** Members of the caller's own brand: name and role only. */
export const useBrandTeam = () =>
  useQuery({
    queryKey: brandPortalKeys.team,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("brand_team");
      if (error) throw error;
      return data;
    },
  });
