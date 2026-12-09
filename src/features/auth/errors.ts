import { isAuthRetryableFetchError } from "@supabase/supabase-js";

/** Plain-words messages. None of them may reveal whether an email has an account. */
export function authErrorMessage(
  error: unknown,
  action: "login" | "signup" | "password" | "reset",
) {
  const { code, status } = (error ?? {}) as { code?: string; status?: number };

  if (isAuthRetryableFetchError(error)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (status === 429) return "Too many attempts. Wait a few minutes and try again.";
  if (code === "weak_password") return "Choose a stronger password.";

  if (action === "login") {
    if (code === "invalid_credentials" || code === "email_not_confirmed") {
      return "Email or password is wrong.";
    }
    return "We couldn't log you in. Please try again.";
  }
  if (action === "reset") return "We couldn't send the email. Please try again.";
  if (action === "signup") {
    return "We couldn't create the account. Check your details, or try logging in.";
  }
  if (code === "same_password") return "Choose a password you haven't used here before.";
  return "We couldn't change the password. Log in again and retry.";
}
