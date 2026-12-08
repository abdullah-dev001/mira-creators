import type { BadgeTone } from "./Chip";

/** Every status value in docs/plan/schema.md. Same name → same label and colour everywhere. */
export const STATUS_TONES = {
  // accounts, brands, creators, services
  pending: "warning",
  active: "success",
  suspended: "danger",
  lead: "default",
  paused: "muted",
  ended: "muted",
  applicant: "default",
  blocked: "danger",
  // projects
  draft: "muted",
  on_hold: "warning",
  completed: "success",
  cancelled: "muted",
  // leads and creator applications
  new: "default",
  contacted: "default",
  demo_booked: "warning",
  proposal_sent: "warning",
  won: "success",
  lost: "muted",
  reviewing: "warning",
  rejected: "danger",
  // campaign creators
  suggested: "muted",
  shortlisted: "default",
  brand_approved: "success",
  brand_passed: "muted",
  invited: "warning",
  accepted: "success",
  declined: "danger",
  contracted: "default",
  drafting: "default",
  draft_submitted: "warning",
  changes_requested: "warning",
  draft_approved: "success",
  posted: "success",
  reported: "success",
  dropped: "muted",
  // deliverables
  submitted: "warning",
  in_review: "warning",
  approved_internal: "default",
  sent_to_brand: "warning",
  approved_brand: "success",
  published: "success",
  // invoices and payouts
  sent: "default",
  partially_paid: "warning",
  paid: "success",
  void: "muted",
  scheduled: "default",
  failed: "danger",
} satisfies Record<string, BadgeTone>;

export type Status = keyof typeof STATUS_TONES;

export const ALL_STATUSES = Object.keys(STATUS_TONES) as Status[];

/** "draft_submitted" → "Draft submitted" */
export function statusLabel(status: string) {
  const words = status.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
