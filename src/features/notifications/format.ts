import { statusLabel } from "@/components/ui/status";

type Meta = Record<string, unknown> | null;

const text = (meta: Meta, key: string) => {
  const v = meta?.[key];
  return typeof v === "string" || typeof v === "number" ? String(v) : "";
};

/** One line for a timeline entry. Unknown actions fall back to a readable label. */
export function activityText(action: string, rawMeta: unknown): string {
  const meta = (rawMeta && typeof rawMeta === "object" ? rawMeta : null) as Meta;
  const code = text(meta, "code");
  const title = text(meta, "title");
  switch (action) {
    case "project_created":
      return `Project created at ${statusLabel(text(meta, "to"))}`;
    case "stage_changed":
      return `Stage: ${statusLabel(text(meta, "from"))} → ${statusLabel(text(meta, "to"))}`;
    case "shortlist_shared":
      return `Shortlist shared (${text(meta, "count") || 0} creators)`;
    case "creator_approved":
      return `${code} approved`;
    case "creator_passed":
      return `${code} passed`;
    case "creator_invited":
      return `${code} invited`;
    case "invite_accepted":
      return `${code} accepted the invite`;
    case "invite_declined":
      return `${code} declined the invite`;
    case "draft_submitted":
      return `Draft submitted: ${title}`;
    case "content_sent":
      return `Sent for review: ${title}`;
    case "content_approved":
      return `Approved: ${title}`;
    case "changes_requested":
      return `Changes requested: ${title}`;
    case "changes_requested_internal":
      return `Mira asked for changes: ${title}`;
    case "report_published":
      return `Report published: ${title}`;
    case "invoice_issued":
      return `Invoice ${text(meta, "number")} issued`;
    case "payout_paid":
      return "Payout paid";
    default:
      return statusLabel(action);
  }
}

/** Only in-app links are followed (the DB checks this too). */
export const safeLink = (link: string | null) =>
  link && /^\/app\/(admin|brand|creator)(\/|$|\?)/.test(link) ? link : null;
