import Papa from "papaparse";
import { z } from "zod";
import type { Database } from "@/lib/database.types";

// Metrics CSV: admin-only import/export. Strict column whitelist, numbers validated with zod,
// nothing is ever evaluated. Exported cells that start with = + - @ (or tab/CR) are neutralised.

export type Platform = Database["public"]["Enums"]["platform"];
export const CSV_PLATFORMS: Platform[] = ["instagram", "tiktok", "youtube", "facebook", "other"];

export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const MAX_ROWS = 300;

export const COUNT_COLUMNS = [
  "views",
  "reach",
  "impressions",
  "likes",
  "comments",
  "shares",
  "saves",
  "link_clicks",
  "profile_visits",
  "promo_orders",
] as const;
export const MONEY_COLUMNS = ["promo_revenue", "internal_cost"] as const;
export const CSV_COLUMNS = [
  "creator_code",
  "label",
  "platform",
  ...COUNT_COLUMNS,
  ...MONEY_COLUMNS,
  "notes",
] as const;
export type CsvColumn = (typeof CSV_COLUMNS)[number];

/** "1,20,000" / " 1200 " → 120000 / 1200; "" → null. Anything else stays a string for zod to refuse. */
const cleanNumber = (v: unknown) => {
  if (v === undefined) return null;
  if (typeof v !== "string") return v;
  const t = v.trim().replace(/,/g, "");
  if (t === "") return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : v;
};

const countField = z.preprocess(
  cleanNumber,
  z
    .number({ message: "must be a whole number" })
    .int("must be a whole number")
    .min(0, "cannot be negative")
    .max(2_000_000_000, "is too large")
    .nullable(),
);
const moneyField = z.preprocess(
  cleanNumber,
  z
    .number({ message: "must be an amount" })
    .min(0, "cannot be negative")
    .max(999_999_999_999, "is too large")
    .nullable(),
);
const text = (max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim() || null : (v ?? null)),
    z.string().max(max, `is longer than ${max} characters`).nullable(),
  );

const shape: Record<string, z.ZodType> = {
  creator_code: text(20),
  label: text(120),
  platform: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() || null : (v ?? null)),
    z.enum(CSV_PLATFORMS as [Platform, ...Platform[]], { message: "is not a platform" }).nullable(),
  ),
  ...Object.fromEntries(COUNT_COLUMNS.map((c) => [c, countField])),
  ...Object.fromEntries(MONEY_COLUMNS.map((c) => [c, moneyField])),
  notes: text(1000),
};

export const metricRowSchema = z.object(shape).refine((r) => r.creator_code || r.label, {
  message: "needs a creator_code or a label",
  path: ["label"],
});

export type MetricValues = {
  campaign_creator_id: string | null;
  label: string | null;
  platform: Platform | null;
  promo_revenue: number | null;
  internal_cost: number | null;
  notes: string | null;
} & Record<(typeof COUNT_COLUMNS)[number], number | null>;

export type PreviewRow = {
  line: number;
  values: MetricValues | null;
  code: string | null;
  errors: string[];
};
export type CsvPreview = { rows: PreviewRow[]; fileErrors: string[] };

/**
 * Parses the CSV text against the whitelist. `codes` maps creator code → campaign_creator id of
 * this project (codes not on the project are row errors).
 */
export function parseMetricsCsv(textIn: string, codes: Map<string, string>): CsvPreview {
  const parsed = Papa.parse<Record<string, string>>(textIn.replace(/^\uFEFF/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    dynamicTyping: false,
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  const headers = parsed.meta.fields ?? [];
  const unknown = headers.filter((h) => !(CSV_COLUMNS as readonly string[]).includes(h));
  const fileErrors: string[] = [];
  if (unknown.length) fileErrors.push(`Unknown columns: ${unknown.join(", ")}.`);
  if (!headers.includes("creator_code") && !headers.includes("label")) {
    fileErrors.push("The file needs a creator_code or a label column.");
  }
  if (parsed.data.length > MAX_ROWS) fileErrors.push(`At most ${MAX_ROWS} rows per import.`);
  if (parsed.data.length === 0) fileErrors.push("The file has no rows.");
  if (fileErrors.length) return { rows: [], fileErrors };

  const rows = parsed.data.map((raw, i): PreviewRow => {
    const line = i + 2;
    const result = metricRowSchema.safeParse(raw);
    if (!result.success) {
      return {
        line,
        values: null,
        code: raw.creator_code?.trim() || null,
        errors: result.error.issues.map((e) => `${String(e.path[0] ?? "row")} ${e.message}`),
      };
    }
    const r = result.data as Record<CsvColumn, unknown>;
    const code = (r.creator_code as string | null)?.toUpperCase() ?? null;
    const ccId = code ? (codes.get(code) ?? null) : null;
    const errors = code && !ccId ? [`creator_code ${code} is not on this project`] : [];
    const values = {
      campaign_creator_id: ccId,
      label: (r.label as string | null) ?? null,
      platform: (r.platform as Platform | null) ?? null,
      notes: (r.notes as string | null) ?? null,
      ...Object.fromEntries([...COUNT_COLUMNS, ...MONEY_COLUMNS].map((c) => [c, r[c] ?? null])),
    } as MetricValues;
    return { line, values: errors.length ? null : values, code, errors };
  });
  return { rows, fileErrors };
}

/** Neutralises spreadsheet formulas, then quotes as RFC 4180. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n']/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (header: readonly string[], rows: unknown[][]) =>
  [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";

export const templateCsv = () =>
  toCsv(CSV_COLUMNS, [
    ["LH-07", "", "instagram", 12000, 8000, 15000, 600, 40, 20, 35, 120, 60, 14, 42000, "", ""],
  ]);

export function downloadText(name: string, body: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
