import type { BadgeTone } from "@/components/ui/Chip";
import type { Database } from "@/lib/database.types";
import { formatPKR } from "@/lib/format";

export type InvoiceStatus = Database["public"]["Enums"]["invoice_status"];
export type PayoutStatus = Database["public"]["Enums"]["payout_status"];

/** Postgres numeric arrives as number or string. */
export const n = (v: unknown): number => {
  const x = typeof v === "number" ? v : Number(v ?? 0);
  return Number.isFinite(x) ? x : 0;
};

/** formatPKR with paisa only when there are any (invoices may carry .50). */
export function pkr(v: unknown) {
  const x = n(v);
  if (Number.isInteger(x)) return formatPKR(x);
  const [whole, dec] = x.toFixed(2).split(".");
  return `${formatPKR(Number(whole))}.${dec}`;
}

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "muted" },
  sent: { label: "Unpaid", tone: "warning" },
  partially_paid: { label: "Part paid", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  void: { label: "Void", tone: "muted" },
};

export const PAYOUT_STATUS: Record<PayoutStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending", tone: "warning" },
  scheduled: { label: "Scheduled", tone: "default" },
  paid: { label: "Paid", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

export const PAYMENT_METHODS = [
  "bank",
  "jazzcash",
  "easypaisa",
  "payoneer",
  "cash",
  "other",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
const METHOD_LABELS: Record<string, string> = {
  bank: "Bank transfer",
  jazzcash: "JazzCash",
  easypaisa: "EasyPaisa",
  payoneer: "Payoneer",
  cash: "Cash",
  other: "Other",
};
export const methodLabel = (m: string | null | undefined) => (m ? (METHOD_LABELS[m] ?? m) : "—");

/** Unpaid and past its due date (Pakistan date). */
export function isOverdue(
  inv: { status: InvoiceStatus; due_date: string | null },
  today = pkToday(),
) {
  return (
    (inv.status === "sent" || inv.status === "partially_paid") &&
    !!inv.due_date &&
    inv.due_date < today
  );
}

/** yyyy-mm-dd in Asia/Karachi. */
export function pkToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(now);
}

/**
 * D-18 advance policy: warn (never block) a payout when the project's issued invoices are less
 * than 50% paid, or when there is no issued invoice yet.
 */
export function payoutWarning(ratio: { invoiced: unknown; paid: unknown } | null | undefined) {
  if (!ratio || n(ratio.invoiced) <= 0) {
    return "This project has no issued invoice yet. Mira's policy is to pay creators after the brand pays at least 50%.";
  }
  const share = n(ratio.paid) / n(ratio.invoiced);
  if (share >= 0.5) return null;
  return `The brand has paid ${Math.floor(share * 100)}% of this project's invoices (${pkr(ratio.paid)} of ${pkr(ratio.invoiced)}). Mira's policy is to pay creators after at least 50%.`;
}

export type PayoutAccount = Record<string, string | undefined>;

/** Lines admin needs to send the money: method + account fields, never shown to brands. */
export function payoutDetails(
  method: string | null,
  account: PayoutAccount | null,
  legalName?: string | null,
) {
  const a = account ?? {};
  const rows: [string, string][] = [];
  if (legalName) rows.push(["Name", legalName]);
  if (method) rows.push(["Method", methodLabel(method)]);
  const labels: Record<string, string> = {
    account_title: "Account title",
    bank_name: "Bank",
    account_number: "Account number",
    iban: "IBAN",
    number: "Number",
    mobile: "Mobile",
    email: "Email",
    title: "Title",
  };
  for (const [k, v] of Object.entries(a)) {
    if (typeof v === "string" && v.trim()) rows.push([labels[k] ?? k.replace(/_/g, " "), v.trim()]);
  }
  return rows;
}

/** "noor-lawn-mira-2026-0001.pdf" */
export function invoiceFileName(brand: string, number: string | null) {
  const slug = `${brand} ${number ?? "invoice"}`
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${slug || "invoice"}.pdf`;
}

/** "1,20,000" / "120000.5" → number; "" → null; anything else → NaN (form shows an error). */
export function parseAmount(v: string): number | null {
  const t = v.replace(/[,\s]/g, "");
  if (t === "") return null;
  return /^\d{1,12}(\.\d{1,2})?$/.test(t) ? Number(t) : Number.NaN;
}

/** Upload errors thrown by the api as "size" / "type". */
export const proofError = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  return m === "size"
    ? "The proof is larger than 10 MB."
    : m === "type"
      ? "Proof must be an image or PDF."
      : null;
};
