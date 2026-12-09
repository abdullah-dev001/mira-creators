import { z } from "zod";
import { COUNT_COLUMNS, CSV_PLATFORMS, MONEY_COLUMNS, type Platform } from "./csv";

const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[,\s]/g, ""))
  .refine((v) => v === "" || /^\d{1,12}(\.\d{1,2})?$/.test(v), "Enter an amount in PKR.")
  .transform((v) => (v === "" ? null : Number(v)));

const count = z
  .string()
  .trim()
  .transform((v) => v.replace(/[,\s]/g, ""))
  .refine((v) => v === "" || /^\d{1,10}$/.test(v), "Whole number.")
  .transform((v) => (v === "" ? null : Number(v)));

export const newReportSchema = z
  .object({
    title: z.string().trim().min(2, "Give the report a name.").max(160),
    period_start: z.iso.date("Pick a date."),
    period_end: z.iso.date("Pick a date."),
  })
  .refine((v) => v.period_end >= v.period_start, {
    path: ["period_end"],
    message: "End must be after the start.",
  });
export type NewReportInput = z.input<typeof newReportSchema>;

export const reportHeaderSchema = z
  .object({
    title: z.string().trim().min(2, "Give the report a name.").max(160),
    period_start: z.iso.date("Pick a date."),
    period_end: z.iso.date("Pick a date."),
    summary: z
      .string()
      .trim()
      .max(4000)
      .transform((v) => v || null),
    highlights: z
      .string()
      .transform((v) =>
        v
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean),
      )
      .refine((l) => l.length <= 10, "At most 10 highlights.")
      .refine((l) => l.every((h) => h.length <= 300), "Each highlight: at most 300 characters."),
    billed_creator_fees: money,
    billed_mira_fee: money,
  })
  .refine((v) => v.period_end >= v.period_start, {
    path: ["period_end"],
    message: "End must be after the start.",
  });
export type ReportHeaderInput = z.input<typeof reportHeaderSchema>;
export type ReportHeaderValues = z.output<typeof reportHeaderSchema>;

export const metricFormSchema = z
  .object({
    campaign_creator_id: z.string().transform((v) => v || null),
    label: z
      .string()
      .trim()
      .max(120)
      .transform((v) => v || null),
    platform: z
      .union([z.enum(CSV_PLATFORMS as [Platform, ...Platform[]]), z.literal("")])
      .transform((v) => v || null),
    ...Object.fromEntries(COUNT_COLUMNS.map((c) => [c, count])),
    ...Object.fromEntries(MONEY_COLUMNS.map((c) => [c, money])),
    notes: z
      .string()
      .trim()
      .max(1000)
      .transform((v) => v || null),
  } as Record<string, z.ZodType>)
  .refine((v) => v.campaign_creator_id || v.label, {
    path: ["label"],
    message: "Pick a creator or give the row a label.",
  });
