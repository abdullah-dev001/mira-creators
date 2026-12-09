import { statusLabel } from "@/components/ui/status";
import { serviceLabel } from "@/features/leads/format";
import type { ServiceKey } from "@/features/services/api";

export const SERVICE_KEYS: ServiceKey[] = [
  "influencer",
  "smm",
  "ugc",
  "ai_automation",
  "shopify",
  "web_dev",
  "app_dev",
];
export const TECH_SERVICES: ServiceKey[] = ["ai_automation", "shopify", "web_dev", "app_dev"];

export const serviceName = (key: ServiceKey) => serviceLabel(key) ?? statusLabel(key);

const KIND_LABELS: Record<string, string> = {
  story_set: "Story set",
  ugc_video: "UGC video",
  static_design: "Static design",
  preview_watermarked: "Watermarked preview",
};
export const kindLabel = (kind: string) => KIND_LABELS[kind] ?? statusLabel(kind);

/** What a brand sees instead of a file name: "Preview v1", "Final v2". */
export const brandFileLabel = (kind: string, version: number) =>
  `${kind === "final" ? "Final" : "Preview"} v${version}`;

export const platformLabel = (p: string | null) =>
  p ? ({ tiktok: "TikTok", youtube: "YouTube" } as Record<string, string>)[p] ?? statusLabel(p) : null;

/** Value for <input type="datetime-local"> from an ISO timestamp (local time). */
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Statuses admin may pick next in the deliverable drawer (current status always included).
 * "Sent to brand" only comes from its button (it needs a brand file); "Published" needs the
 * live post link (the database refuses it otherwise).
 */
const ADMIN_DELIVERABLE_NEXT: Record<string, string[]> = {
  pending: ["submitted", "in_review", "approved_internal", "cancelled"],
  submitted: ["in_review", "changes_requested", "approved_internal", "cancelled"],
  in_review: ["changes_requested", "approved_internal", "cancelled"],
  changes_requested: ["submitted", "in_review", "approved_internal", "cancelled"],
  approved_internal: ["in_review", "changes_requested", "cancelled"],
  sent_to_brand: ["in_review", "approved_brand", "cancelled"],
  approved_brand: ["sent_to_brand", "published", "cancelled"],
  published: ["approved_brand"],
  cancelled: ["pending"],
};

export function adminNextStatuses(current: string, hasPostLink: boolean): string[] {
  const next = (ADMIN_DELIVERABLE_NEXT[current] ?? []).filter(
    (s) => s !== "published" || hasPostLink,
  );
  return [current, ...next];
}
