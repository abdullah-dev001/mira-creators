import { z } from "zod";
import { DELIVERABLE_KINDS, FILE_KINDS } from "./api";
import { PLATFORMS } from "./briefs";
import { isDriveUrl } from "./files";

const SERVICE_KEYS = [
  "influencer",
  "smm",
  "ugc",
  "ai_automation",
  "shopify",
  "web_dev",
  "app_dev",
] as const;

const optionalDate = z.union([z.iso.date(), z.literal("")]).transform((v) => v || null);

export const projectBasicsSchema = z
  .object({
    brand_id: z.uuid("Pick a brand."),
    service_key: z.enum(SERVICE_KEYS, "Pick a service."),
    title: z.string().trim().min(2, "Give the project a name.").max(160),
    start_date: optionalDate,
    due_date: optionalDate,
  })
  .refine((v) => !v.start_date || !v.due_date || v.due_date >= v.start_date, {
    path: ["due_date"],
    message: "Due date must be after the start date.",
  });
export type ProjectBasicsInput = z.input<typeof projectBasicsSchema>;
export type ProjectBasicsValues = z.output<typeof projectBasicsSchema>;

const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[,\s]/g, ""))
  .refine((v) => v === "" || /^\d{1,10}(\.\d{1,2})?$/.test(v), "Enter an amount in PKR.")
  .transform((v) => (v === "" ? null : Number(v)));

export const projectInternalSchema = z.object({
  budget_creator_fees: money,
  agency_fee_pct: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) <= 100, "0–100.")
    .transform(Number),
  agency_fee_min: money.refine((v) => v !== null, "Enter an amount in PKR."),
  internal_notes: z
    .string()
    .trim()
    .max(8000)
    .transform((v) => v || null),
});
export type ProjectInternalInput = z.input<typeof projectInternalSchema>;
export type ProjectInternalValues = z.output<typeof projectInternalSchema>;

export const deliverableSchema = z.object({
  title: z.string().trim().min(1, "Give it a title.").max(160),
  kind: z.enum(DELIVERABLE_KINDS),
  platform: z.union([z.enum(PLATFORMS), z.literal("")]).transform((v) => v || null),
  scheduled_for: z
    .string()
    .refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Pick a date and time.")
    .transform((v) => (v ? new Date(v).toISOString() : null)),
  due_date: optionalDate,
  caption: z
    .string()
    .trim()
    .max(4000)
    .transform((v) => v || null),
});
export type DeliverableInput = z.input<typeof deliverableSchema>;
export type DeliverableValues = z.output<typeof deliverableSchema>;

export const driveLinkSchema = z
  .string()
  .trim()
  .refine(isDriveUrl, "Paste a Google Drive link (https://drive.google.com/…).");

export const fileFormSchema = z.object({
  kind: z.enum(FILE_KINDS),
  version: z.coerce.number<string>().int().min(1, "1 or more.").max(999),
  note: z.string().trim().max(1000),
});

export const reviewFeedbackSchema = z
  .string()
  .trim()
  .min(3, "Tell the team what to change.")
  .max(2000, "Keep it under 2000 characters.");
