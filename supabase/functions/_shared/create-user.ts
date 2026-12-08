// Rules for admin-create-user, shared by the edge function (Deno) and the admin UI + tests (Vite).
// Only imports `zod`, which both sides resolve.
import { z } from "zod";

export const CREATE_USER_ERROR = "Could not create the login. Check the details and try again.";

export const createUserSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("brand"),
    email: z.email().trim().toLowerCase().max(254),
    full_name: z.string().trim().min(1).max(120),
    brand_id: z.uuid(),
    member_role: z.enum(["owner", "member"]).default("member"),
  }),
  z.object({
    role: z.literal("creator"),
    email: z.email().trim().toLowerCase().max(254),
    full_name: z.string().trim().min(1).max(120),
    creator_id: z.uuid(),
  }),
]);
export type CreateUserInput = z.input<typeof createUserSchema>;
export type CreateUserValues = z.output<typeof createUserSchema>;

export type CreateUserResult =
  { ok: true; user_id: string; password: string } | { ok: false; error: string };

// No look-alikes (0/O, 1/l/I) so it can be read out on WhatsApp.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
export const TEMP_PASSWORD_LENGTH = 16;

/** Random temp password from the platform CSPRNG; rejection sampling keeps it unbiased. */
export function generateTempPassword(length = TEMP_PASSWORD_LENGTH): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length * 2));
    for (const b of bytes) {
      if (b < limit && out.length < length) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

type CallerDeps = {
  /** Verifies the JWT with Supabase Auth; null when invalid or expired. */
  userIdFromToken: (token: string) => Promise<string | null>;
  /** Reads the caller's profile from the database (never from token claims). */
  profile: (userId: string) => Promise<{ role: string; status: string } | null>;
};

/** The caller's user id when they are an active admin, else null. */
export async function authorizeAdmin(
  authHeader: string | null,
  deps: CallerDeps,
): Promise<string | null> {
  const token = authHeader?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return null;
  const userId = await deps.userIdFromToken(token).catch(() => null);
  if (!userId) return null;
  const p = await deps.profile(userId).catch(() => null);
  return p?.role === "admin" && p.status === "active" ? userId : null;
}
