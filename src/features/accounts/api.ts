import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";
import { brandKeys } from "@/features/brands/api";
import { creatorKeys } from "@/features/creators/api";
import type { CreateUserInput } from "../../../supabase/functions/_shared/create-user";
import { useTempPassword } from "./temp-password-store";

export type PendingAccount =
  Database["public"]["Functions"]["admin_pending_accounts"]["Returns"][number];

export const accountKeys = {
  pending: ["pending-accounts"] as const,
};

export const usePendingAccounts = () =>
  useQuery({
    queryKey: accountKeys.pending,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_pending_accounts");
      if (error) throw error;
      return data;
    },
  });

/**
 * Calls the admin-create-user edge function. The temp password is returned once, handed to the
 * temp password store (here, so it arrives even if the form has unmounted) and never cached.
 */
export function useCreateLogin() {
  const client = useQueryClient();
  const show = useTempPassword((s) => s.show);
  return useMutation({
    gcTime: 0,
    mutationFn: async (input: CreateUserInput) => {
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean;
        password?: string;
      }>("admin-create-user", { body: input });
      if (error || !data?.ok || !data.password) throw new Error("create-login");
      return data.password;
    },
    onSuccess: (password, input) => {
      show({ title: "Login created", email: input.email, password });
      if (input.role === "brand") {
        client.invalidateQueries({ queryKey: brandKeys.members(input.brand_id) });
      } else {
        client.invalidateQueries({ queryKey: creatorKeys.all });
        client.invalidateQueries({ queryKey: creatorKeys.detail(input.creator_id) });
      }
    },
  });
}

/** New temp password for a brand or creator login (admin-reset-password edge function). */
export function useResetPassword() {
  const client = useQueryClient();
  const show = useTempPassword((s) => s.show);
  return useMutation({
    gcTime: 0,
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke<{
        ok: boolean;
        email?: string;
        password?: string;
      }>("admin-reset-password", { body: { user_id: userId } });
      if (error || !data?.ok || !data.email || !data.password) throw new Error("reset-password");
      return { email: data.email, password: data.password };
    },
    onSuccess: ({ email, password }) => {
      show({ title: "Password reset", email, password });
      // Member rows show "has not changed temp password".
      client.invalidateQueries({ queryKey: brandKeys.all });
    },
  });
}

type Approve = { userId: string; brandId?: string; creatorId?: string; city?: string };

export function useApproveAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, brandId, creatorId, city }: Approve) => {
      const { error } = await supabase.rpc("admin_approve_account", {
        p_user: userId,
        p_brand_id: brandId,
        p_creator_id: creatorId,
        p_city: city,
      });
      if (error) throw error;
    },
    onMutate: async ({ userId }) => removePending(client, userId),
    onError: (_e, _v, ctx) => ctx?.rollback(),
    onSettled: (_d, _e, { brandId }) => {
      client.invalidateQueries({ queryKey: accountKeys.pending });
      client.invalidateQueries({ queryKey: creatorKeys.all });
      if (brandId) client.invalidateQueries({ queryKey: brandKeys.members(brandId) });
    },
  });
}

/** Reject = suspend. The profile trigger stops an admin from suspending themself. */
export function useRejectAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error, count } = await supabase
        .from("profiles")
        .update({ status: "suspended" }, { count: "exact" })
        .eq("id", userId)
        .eq("status", "pending");
      if (error) throw error;
      if (count === 0) throw new Error("not-pending");
    },
    onMutate: async (userId) => removePending(client, userId),
    onError: (_e, _v, ctx) => ctx?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: accountKeys.pending }),
  });
}

async function removePending(client: ReturnType<typeof useQueryClient>, userId: string) {
  await client.cancelQueries({ queryKey: accountKeys.pending });
  const before = client.getQueryData<PendingAccount[]>(accountKeys.pending);
  client.setQueryData<PendingAccount[]>(accountKeys.pending, (rows) =>
    rows?.filter((r) => r.id !== userId),
  );
  return { rollback: () => client.setQueryData(accountKeys.pending, before) };
}
