import type { BadgeTone } from "@/components/ui/Chip";
import type { MyCampaign } from "@/features/campaigns/api";
import { formatDate } from "@/lib/format";
import type { Task } from "./api";

/** What a creator reads for a deliverable status (internal review steps stay "With Mira"). */
const TASK_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Draft due", tone: "warning" },
  submitted: { label: "With Mira", tone: "default" },
  in_review: { label: "With Mira", tone: "default" },
  changes_requested: { label: "Changes needed", tone: "danger" },
  approved_internal: { label: "With the brand", tone: "default" },
  sent_to_brand: { label: "With the brand", tone: "default" },
  approved_brand: { label: "Approved · post it", tone: "success" },
  published: { label: "Live", tone: "success" },
};

export const taskStatus = (status: string) =>
  TASK_STATUS[status] ?? { label: "In progress", tone: "muted" as BadgeTone };

/** Campaign statuses that have work (from the contract on). */
export const WORK_STATUSES: MyCampaign["status"][] = [
  "contracted",
  "drafting",
  "draft_submitted",
  "changes_requested",
  "draft_approved",
  "posted",
  "reported",
  "paid",
];
export const OPEN_WORK: MyCampaign["status"][] = [
  "contracted",
  "drafting",
  "draft_submitted",
  "changes_requested",
  "draft_approved",
];
/** Fee is owed (not paid yet) once the creator is contracted. */
export const FEE_PENDING: MyCampaign["status"][] = [...OPEN_WORK, "posted", "reported"];
/** Work that is finished (posted onward). */
export const DONE_WORK = WORK_STATUSES.filter((s) => !OPEN_WORK.includes(s));

/** "Draft due in 2 days", "Draft due today", "Draft 3 days late"; null when nothing is due. */
export function dueLabel(tasks: Task[], now = new Date()) {
  const open = tasks.filter((t) => t.can_upload && t.due_date);
  if (!open.length) return null;
  return dueText(open.map((t) => t.due_date as string).sort()[0], now);
}

/** The same text from the earliest open due date (my_campaigns_page.next_draft_due). */
export function dueText(due: string | null, now = new Date()) {
  if (!due) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const [y, m, d] = due.split("-").map(Number);
  const days = Math.round((new Date(y, m - 1, d).getTime() - today) / 86_400_000);
  if (days === 0) return "Draft due today";
  if (days === 1) return "Draft due tomorrow";
  if (days > 1 && days <= 6) return `Draft due in ${days} days`;
  if (days < 0) return `Draft ${-days} day${days === -1 ? "" : "s"} late`;
  return `Draft due ${formatDate(due, now)}`;
}

/** The campaign the creator should look at first: changes needed, then earliest post date. */
export function currentCampaign(campaigns: MyCampaign[]) {
  const rank = (c: MyCampaign) =>
    c.status === "changes_requested" ? 0 : c.status === "draft_approved" ? 1 : 2;
  return (
    campaigns
      .filter((c) => OPEN_WORK.includes(c.status))
      .sort(
        (a, b) => rank(a) - rank(b) || (a.post_by ?? "9999").localeCompare(b.post_by ?? "9999"),
      )[0] ?? null
  );
}
