import type { BrandReport } from "./api";
import { fmtCount, fmtCpv, fmtMoney, fmtPct, fmtRoas, num } from "./format";

/**
 * The six KPI cards, same order on screen and in the PDF. Cost KPIs come from the brand RPC,
 * which uses billed amounts only (creator fees + Mira fee as invoiced), never internal costs.
 */
export function kpis(r: BrandReport) {
  return [
    { label: "Total views", value: fmtCount(num(r.views)) },
    { label: "Reach", value: fmtCount(num(r.reach)) },
    { label: "Engagement rate", value: fmtPct(num(r.engagement_rate)) },
    { label: "Cost per view", value: fmtCpv(num(r.cpv)) },
    { label: "Promo code orders", value: fmtCount(num(r.promo_orders)) },
    { label: "ROAS", value: fmtRoas(num(r.roas)) },
    { label: "Cost per creator", value: fmtMoney(num(r.cost_per_creator)) },
    { label: "Link clicks", value: fmtCount(num(r.link_clicks)) },
    { label: "Promo revenue", value: fmtMoney(num(r.promo_revenue)) },
  ];
}

const PLATFORM_NAMES: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  facebook: "Facebook",
  other: "Other",
};
export const platformName = (p: string | null) => (p ? (PLATFORM_NAMES[p] ?? p) : "—");
