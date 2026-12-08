import type { Database } from "@/lib/database.types";

export type CcStatus = Database["public"]["Enums"]["cc_status"];

/** Agency fee: pct of creator fees, never below the minimum (D: 20%, min PKR 20,000). 0 with no fees. */
export function calcAgencyFee(creatorFees: number, pct: number, min: number) {
  if (creatorFees <= 0) return 0;
  return Math.max(Math.round((creatorFees * pct) / 100), min);
}

/** Rows that still count towards what the brand pays. */
export const COUNTS_FOR_MONEY = (status: CcStatus) =>
  !["suggested", "brand_passed", "declined", "dropped"].includes(status);

/** "Noor Lawn" + "LH-07" → "NOOR-LH07" (the brand-side promo code for this creator). */
export function promoCode(brandName: string, code: string) {
  const brand = (brandName.split(/\s+/)[0] ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
  const creator = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return brand ? `${brand}-${creator}` : creator;
}

/** "LH-07" → "LH" for the avatar square. */
export const codePrefix = (code: string) => code.split("-")[0] ?? code;

/** Moves an admin makes with admin_set_cc_status (the rest have their own action). */
export const ADMIN_NEXT: Partial<Record<CcStatus, CcStatus[]>> = {
  contracted: ["drafting"],
  drafting: ["draft_submitted"],
  draft_submitted: ["draft_approved", "changes_requested"],
  changes_requested: ["draft_submitted"],
  draft_approved: ["posted"],
  posted: ["reported"],
  reported: ["paid"],
};

export const canDrop = (status: CcStatus) =>
  !["posted", "reported", "paid", "dropped"].includes(status);

/** What a brand reads for each status on its shortlist. */
const BRAND_LABELS: Partial<Record<CcStatus, string>> = {
  shortlisted: "Waiting for you",
  brand_approved: "Approved",
  brand_passed: "Passed",
  invited: "Invited",
  accepted: "Confirmed",
  declined: "Not available",
  contracted: "Contracted",
  drafting: "Making content",
  draft_submitted: "Draft in review",
  changes_requested: "Revising",
  draft_approved: "Draft approved",
  posted: "Live",
  reported: "Reported",
  paid: "Done",
  dropped: "Not going ahead",
};
export const brandStatusLabel = (s: CcStatus) => BRAND_LABELS[s] ?? s;

export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
