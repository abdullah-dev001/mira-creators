// Rules for admin-reset-password, shared by the edge function (Deno) and the tests (Vite).
import { z } from "zod";
import { generateTempPassword } from "./create-user.ts";

export const RESET_PASSWORD_ERROR = "Could not reset the password. Try again.";

export const resetPasswordSchema = z.object({ user_id: z.uuid() });

export type ResetDeps = {
  /** The target's role and login email; null when there is no such user. */
  target: (userId: string) => Promise<{ role: string; email: string } | null>;
  setPassword: (userId: string, password: string) => Promise<boolean>;
  /** Must run after setPassword: a password write clears the flag. */
  requireChange: (userId: string) => Promise<boolean>;
};

export type ResetResult =
  { status: 200; email: string; password: string } | { status: 400 | 403 | 500 };

/** The caller is already verified as an active admin. Only brand and creator logins can be reset. */
export async function resetPassword(body: unknown, deps: ResetDeps): Promise<ResetResult> {
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) return { status: 400 };
  const userId = parsed.data.user_id;
  const target = await deps.target(userId);
  if (!target) return { status: 400 };
  // Never another admin (or yourself) from the app.
  if (target.role !== "brand" && target.role !== "creator") return { status: 403 };

  const password = generateTempPassword();
  if (!(await deps.setPassword(userId, password))) return { status: 500 };
  if (!(await deps.requireChange(userId))) return { status: 500 };
  return { status: 200, email: target.email, password };
}
