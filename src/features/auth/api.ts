import { isAuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useContext } from "react";
import { clearRuntimeCaches } from "@/features/pwa/clear";
import { supabase } from "@/lib/supabase";
import type { ForgotPasswordValues, LoginValues, SignupValues } from "./schemas";
import { SessionContext } from "./session-context";

export const authKeys = {
  me: (userId: string | undefined) => ["me", userId] as const,
};

/** Calls back with the saved session first, then on every change. Returns the unsubscribe. */
export function watchSession(onChange: (session: Session | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => onChange(session));
  return () => data.subscription.unsubscribe();
}

export const useSession = () => useContext(SessionContext);

async function fetchMe(userId: string) {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (error) throw error;
  return data;
}

export function useMe() {
  const userId = useSession()?.user.id;
  return useQuery({
    queryKey: authKeys.me(userId),
    queryFn: () => fetchMe(userId!),
    enabled: Boolean(userId),
    // So an approval shows up as soon as the user comes back to the tab.
    refetchOnWindowFocus: "always",
  });
}

async function signIn({ email, password }: LoginValues) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** The database decides what the role in the metadata is worth (see handle_new_user). */
async function signUp({ email, password, fullName, role }: SignupValues) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // With "Confirm email" on, the link signs the user in on /login, which moves them on.
    options: {
      data: { full_name: fullName, role },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });
  if (error) throw error;
  return { signedIn: Boolean(data.session) };
}

async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export class WrongCurrentPassword extends Error {}

/** Profile: checks the current password by signing in again, then sets the new one. */
async function changeOwnPassword({ email, current, password }: { email: string; current: string; password: string }) {
  const check = await supabase.auth.signInWithPassword({ email, password: current });
  if (check.error) {
    if (check.error.status === 400) throw new WrongCurrentPassword("wrong current password");
    throw check.error;
  }
  await updatePassword(password);
}

/**
 * Sends the reset email. Unknown addresses are not an error for the caller: the page shows the
 * same message either way, so nobody can learn whether an email has an account.
 */
async function requestPasswordReset({ email }: ForgotPasswordValues) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  // Only a network failure or rate limit is worth telling the user about.
  if (error && (isAuthRetryableFetchError(error) || error.status === 429)) throw error;
}

export const useSignIn = () => useMutation({ mutationFn: signIn });
export const useRequestPasswordReset = () => useMutation({ mutationFn: requestPasswordReset });
export const useSignUp = () => useMutation({ mutationFn: signUp });

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    // "local": log out this device only.
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    },
    // Nothing from this user stays on the device: query cache + service-worker runtime caches.
    onSuccess: async () => {
      queryClient.clear();
      await clearRuntimeCaches();
    },
  });
}

export function useChangeOwnPassword() {
  const queryClient = useQueryClient();
  const session = useSession();
  return useMutation({
    mutationFn: (v: { current: string; password: string }) =>
      changeOwnPassword({ email: session?.user.email ?? "", ...v }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.me(session?.user.id) }),
  });
}

export function useUpdatePassword() {
  const queryClient = useQueryClient();
  const userId = useSession()?.user.id;
  return useMutation({
    mutationFn: updatePassword,
    // The database clears must_change_password; reload the profile to see it.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.me(userId) }),
  });
}
