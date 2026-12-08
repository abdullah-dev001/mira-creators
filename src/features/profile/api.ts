import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authKeys, useSession } from "@/features/auth/api";
import { supabase } from "@/lib/supabase";
import type { Theme } from "@/stores/ui";
import type { ProfileValues } from "./schemas";

/** Own name + phone (role, status and the password flag are refused by the database). */
export function useUpdateProfile() {
  const client = useQueryClient();
  const userId = useSession()?.user.id;
  return useMutation({
    mutationFn: async (v: ProfileValues) => {
      if (!userId) throw new Error("signed out");
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: v.full_name, phone: v.phone })
        .eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: authKeys.me(userId) }),
  });
}

/** Saves the theme on the profile too, so it follows the user to another device. */
export function useSaveTheme() {
  const userId = useSession()?.user.id;
  return useMutation({
    mutationFn: async (theme: Theme) => {
      if (!userId) return;
      const { error } = await supabase.from("profiles").update({ theme }).eq("id", userId);
      if (error) throw error;
    },
  });
}
