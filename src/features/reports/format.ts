import { formatDate, formatPKR } from "@/lib/format";

// South Asian grouping (1,20,000) like formatPKR (D-26: ICU's en-PK groups in thousands only).
const count = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const twoDp = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const oneDp = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

type Num = number | null | undefined;
const has = (v: Num): v is number => typeof v === "number" && Number.isFinite(v);

export const fmtCount = (v: Num) => (has(v) ? count.format(v) : "—");
export const fmtPct = (v: Num) => (has(v) ? `${oneDp.format(v)}%` : "—");
export const fmtRoas = (v: Num) => (has(v) ? `${twoDp.format(v)}×` : "—");
export const fmtMoney = (v: Num) => (has(v) ? formatPKR(v) : "—");
/** Cost per view is often under a rupee: keep paisa. */
export const fmtCpv = (v: Num) => (has(v) ? `PKR ${twoDp.format(v)}` : "—");

export const fmtPeriod = (start: string, end: string) =>
  `${formatDate(start)} – ${formatDate(end)}`;

/** Numbers come from Postgres numeric as number or string; normalise. */
export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export type InternalRow = {
  views: number | null;
  promo_revenue: number | null;
  internal_cost: number | null;
};

/** Mira-only totals from internal costs (admin screen only; never in the brand view or PDF). */
export function internalTotals(rows: InternalRow[]) {
  const views = rows.reduce((s, r) => s + (num(r.views) ?? 0), 0);
  const revenue = rows.reduce((s, r) => s + (num(r.promo_revenue) ?? 0), 0);
  const cost = rows.reduce((s, r) => s + (num(r.internal_cost) ?? 0), 0);
  return {
    cost,
    cpv: cost > 0 ? ratio(cost, views) : null,
    roas: ratio(revenue, cost),
  };
}

/** PDF file name: "noor-lawn-summer-report-2026-11.pdf". */
export function pdfFileName(brand: string, title: string, periodEnd: string) {
  const slug = `${brand} ${title}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "report"}-${periodEnd.slice(0, 7)}.pdf`;
}
