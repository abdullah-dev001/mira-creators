import type { Tables } from "@/lib/database.types";

export type Profile = Tables<"profiles">;
export type Role = Profile["role"];

export const homeFor = (role: Role) => `/app/${role}`;

/** Where this account is allowed to be. "suspended" is a screen, not a path. */
export function accountPath(profile: Pick<Profile, "role" | "status" | "must_change_password">) {
  if (profile.status === "suspended") return "suspended";
  if (profile.must_change_password) return "/change-password";
  if (profile.status !== "active") return "/pending";
  return homeFor(profile.role);
}

const ORIGIN = "https://internal.invalid";

/** The `?next=` value if it is a path inside this site, otherwise `/app` (no open redirects). */
export function safeNext(next: string | null | undefined) {
  const fallback = "/app";
  // Browsers treat "\" like "/" and drop tabs and newlines, so "/\evil.com" would leave the site.
  // eslint-disable-next-line no-control-regex
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) {
    return fallback;
  }
  const url = new URL(next, ORIGIN);
  // Dot segments can collapse into "//host" after parsing; /login and /signup would loop.
  if (url.origin !== ORIGIN || url.pathname.startsWith("//")) return fallback;
  if (/^\/(login|signup)(\/|$)/.test(url.pathname)) return fallback;
  return url.pathname + url.search + url.hash;
}
