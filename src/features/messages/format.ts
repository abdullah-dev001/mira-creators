// Pure helpers for messages: link splitting, friendly send errors, day labels.

import { format, isSameDay, isSameYear, isToday, isYesterday, parseISO } from "date-fns";

export const MESSAGE_MAX = 4000;
export const MAX_ATTACHMENTS = 5;
/** Shown to a brand/creator once, the first time one of their messages was masked. */
export const MASKED_NOTICE = "Contact details are hidden. Mira handles all coordination.";

export type Segment = { kind: "text" | "link"; value: string };

const URL_RE = /\bhttps:\/\/[^\s<>"']+/g;

/**
 * Splits text into plain parts and https links. Only used for messages from Mira (admin):
 * everything else is rendered as plain text. Trailing punctuation stays outside the link.
 */
export function splitLinks(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_RE)) {
    let url = match[0];
    const trail = url.match(/[).,;:!?]+$/)?.[0] ?? "";
    url = url.slice(0, url.length - trail.length);
    const start = match.index;
    if (start > last) out.push({ kind: "text", value: text.slice(last, start) });
    if (isSafeLink(url)) out.push({ kind: "link", value: url });
    else out.push({ kind: "text", value: url });
    last = start + url.length;
  }
  if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
  return out;
}

function isSafeLink(value: string) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

type DbError = { code?: string; message?: string };

/** A friendly line for the composer instead of a raw database error. */
export function sendErrorText(error: unknown): string {
  const e = (error ?? {}) as DbError;
  const message = e.message ?? "";
  if (message.includes("MESSAGE_RATE_LIMIT")) return "You're sending too fast, wait a minute.";
  if (message.includes("MESSAGE_TOO_LONG") || message === "too-long")
    return `That message is too long (max ${MESSAGE_MAX.toLocaleString("en-IN")} characters).`;
  if (message === "size" || message === "type" || message.includes("file type"))
    return "Only images (JPG, PNG, WebP) or PDFs up to 10 MB.";
  if (message === "too-many") return `Up to ${MAX_ATTACHMENTS} files per message.`;
  if (e.code === "42501") return "You can't send messages in this conversation.";
  return "Couldn't send. Check your connection and try again.";
}

/** "Today", "Yesterday", "Mon 14 Dec", or "14 Dec 2025" for older years. */
export function dayLabel(value: string, now = new Date()) {
  const date = parseISO(value);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, isSameYear(date, now) ? "EEE d MMM" : "d MMM yyyy");
}

export const timeLabel = (value: string) => format(parseISO(value), "h:mm a");

/** Thread list time: "4:05 PM" today, else "14 Dec". */
export function listTime(value: string, now = new Date()) {
  const date = parseISO(value);
  if (isSameDay(date, now)) return format(date, "h:mm a");
  return format(date, isSameYear(date, now) ? "d MMM" : "d MMM yy");
}

/** "1.2 MB" / "340 KB". */
export function fileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Messages from the same sender within 5 minutes are shown as one group (Slack style). */
export function startsGroup(
  prev: { sender_label: string; created_at: string } | undefined,
  cur: { sender_label: string; created_at: string },
) {
  if (!prev) return true;
  if (prev.sender_label !== cur.sender_label) return true;
  const a = parseISO(prev.created_at);
  const b = parseISO(cur.created_at);
  return !isSameDay(a, b) || b.getTime() - a.getTime() > 5 * 60_000;
}
