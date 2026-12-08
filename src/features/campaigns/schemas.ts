import { format } from "date-fns";
import { z } from "zod";

const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[,\s]/g, ""))
  .refine((v) => v === "" || /^\d{1,10}$/.test(v), "Enter an amount in PKR.")
  .transform((v) => (v === "" ? null : Number(v)));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters.`)
    .transform((v) => v || null);

/** Admin edit of one shortlist row (same limits as the database). */
export const campaignCreatorSchema = z.object({
  creator_fee: money,
  deliverables_summary: optionalText(200),
  post_by: z.union([z.iso.date("Pick a date."), z.literal("")]).transform((v) => v || null),
  promo_code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => v === "" || /^[A-Z0-9-]{2,40}$/.test(v), "Letters, numbers and dashes only.")
    .transform((v) => v || null),
  brief_override: optionalText(4000),
  notes_internal: optionalText(4000),
});
export type CampaignCreatorInput = z.input<typeof campaignCreatorSchema>;
export type CampaignCreatorValues = z.output<typeof campaignCreatorSchema>;

export const decisionSchema = z.enum(["approve", "pass", "undo"]);
export const inviteAnswerSchema = z.enum(["accept", "decline"]);
export const signedOnSchema = z.iso
  .date("Pick the signing date.")
  .refine((v) => v <= format(new Date(), "yyyy-MM-dd"), "The date cannot be in the future.");
