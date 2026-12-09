import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/lib/database.types";
import { PAGE_SIZE, pageParams, patchPages, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";
import { brandKeys } from "@/features/brands/api";
import { creatorKeys } from "@/features/creators/api";
import type { CreateUserInput } from "../../../supabase/functions/_shared/create-user";
import { useTempPassword } from "./temp-password-store";

export type PendingAccount =
  Database["public"]["Functions"]["admin_pending_accounts_page"]["Returns"][number];

export const accountKeys = {
  pending: ["pending-accounts"] as const,
};

type PendingCursor = { at: string; id: string };

/** Oldest sign-up first, in pages. */
export const usePendingAccounts = () =>
  useInfiniteQuery({
    queryKey: accountKeys.pending,
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc("admin_pending_accounts_page", {
        p_cursor: (pageParam as PendingCursor | null) ?? undefined,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data, PAGE_SIZE, (r) => ({ at: r.created_at, id: r.id }));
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

/** Reject = suspend (also ends any session). Admins cannot suspend themselves. */
export function useRejectAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("admin_set_account_status", {
        p_user: userId,
        p_status: "suspended",
      });
      if (error) throw error;
    },
    onMutate: async (userId) => removePending(client, userId),
    onError: (_e, _v, ctx) => ctx?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: accountKeys.pending }),
  });
}

async function removePending(client: ReturnType<typeof useQueryClient>, userId: string) {
  await client.cancelQueries({ queryKey: accountKeys.pending });
  return {
    rollback: patchPages<PendingAccount>(client, accountKeys.pending, (r) =>
      r.id === userId ? null : r,
    ),
  };
}

export type AccountStatus = Database["public"]["Enums"]["account_status"];

/** Admin: one login's status (suspended or not), for the Suspend / Reactivate buttons. */
export const useAccountStatus = (userId: string | null) =>
  useQuery({
    queryKey: ["account-status", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("status")
        .eq("id", userId as string)
        .single();
      if (error) throw error;
      return data.status as AccountStatus;
    },
  });

/**
 * Admin: suspend (cuts access at once: RLS checks the status on every request and the sessions
 * are ended) or reactivate a suspended login.
 */
export function useSetAccountStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, status }: { userId: string; status: "active" | "suspended" }) => {
      const { error } = await supabase.rpc("admin_set_account_status", {
        p_user: userId,
        p_status: status,
      });
      if (error) throw error;
    },
    onSettled: (_d, _e, { userId }) => {
      client.invalidateQueries({ queryKey: ["account-status", userId] });
      // Brand member lists show each member's status.
      client.invalidateQueries({ queryKey: ["brand"] });
    },
  });
}

/** Admin: take someone off a brand (their login is suspended if no brand is left). */
export function useRemoveBrandMember(brandId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("admin_remove_brand_member", {
        p_brand: brandId,
        p_user: userId,
      });
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: brandKeys.members(brandId) }),
  });
}
