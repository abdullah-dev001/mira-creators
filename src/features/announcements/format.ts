// Pure helpers for announcements: WhatsApp copy, audience text, friendly errors.

export const POST_MAX = 2000;
export const REPLY_MAX = 1000;
export const ADMIN_REPLY_MAX = 2000;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export type Audience = "everyone" | "creators" | "brands";
export type PostStatus = "draft" | "published" | "unpublished";

/** Only https links, max 500 characters (the database checks the same). */
export function isHttpsUrl(value: string) {
  if (value.length > 500 || /[\s<>"']/.test(value)) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Plain text for pasting into WhatsApp: the post, then the link on its own line. */
export function whatsappText(post: { body: string; link_url: string | null }) {
  const body = post.body.trim();
  return post.link_url ? `${body}\n\n${post.link_url}` : body;
}

const titleCase = (s: string) => s.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

/** "Everyone", "All brands", "Creators · Lahore, Karachi · skincare". */
export function audienceText(audience: string, cities: string[] = [], niches: string[] = []) {
  if (audience === "brands") return "All brands";
  const base = audience === "creators" ? "Creators" : "Everyone";
  const parts = [base];
  if (cities.length) parts.push(cities.map(titleCase).join(", "));
  if (niches.length) parts.push(niches.join(", "));
  if (audience === "everyone" && (cities.length || niches.length)) {
    return `All brands + creators · ${parts.slice(1).join(" · ")}`;
  }
  return parts.join(" · ");
}

/** Effective state for the admin list. */
export function postState(p: { status: string; expires_at: string | null }, now = new Date()) {
  if (p.status === "published" && p.expires_at && new Date(p.expires_at) <= now) return "expired";
  return p.status as PostStatus;
}

type DbError = { code?: string; message?: string };

/** Friendly line for the reply composer instead of a raw database error. */
export function replyErrorText(error: unknown, max = REPLY_MAX): string {
  const e = (error ?? {}) as DbError;
  const message = e.message ?? "";
  if (message.includes("MESSAGE_RATE_LIMIT")) return "You're sending too fast, wait a minute.";
  if (message.includes("MESSAGE_TOO_LONG") || message === "too-long")
    return `That reply is too long (max ${max.toLocaleString("en-IN")} characters).`;
  if (e.code === "42501") return "This announcement is no longer available.";
  if (e.code === "22023") return "This person can no longer see this announcement.";
  return "Couldn't send. Check your connection and try again.";
}

/** Friendly line for the post editor. */
export function saveErrorText(error: unknown): string {
  const e = (error ?? {}) as DbError;
  const message = e.message ?? "";
  if (message.includes("ANNOUNCEMENT_EXPIRED"))
    return "The expiry date has passed. Change or clear it first.";
  if (message === "type") return "Only JPG, PNG or WebP images.";
  if (message === "size") return "The image must be 5 MB or smaller.";
  if (e.code === "23514") return "Check the text (1–2000 characters) and the link (https only).";
  return "Couldn't save. Check your connection and try again.";
}
