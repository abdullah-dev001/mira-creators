import { z } from "zod";
import { APPLICATION_STATUSES, LEAD_STATUSES } from "./api";

export const leadEditSchema = z.object({
  status: z.enum(LEAD_STATUSES),
  next_follow_up: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date")
    .transform((v) => (v === "" ? null : v)),
  notes: z
    .string()
    .trim()
    .max(4000, "Keep notes under 4000 characters")
    .transform((v) => (v === "" ? null : v)),
});
export type LeadEditInput = z.input<typeof leadEditSchema>;
export type LeadEditValues = z.output<typeof leadEditSchema>;

export const applicationEditSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  notes: z
    .string()
    .trim()
    .max(4000, "Keep notes under 4000 characters")
    .transform((v) => (v === "" ? null : v)),
});
export type ApplicationEditInput = z.input<typeof applicationEditSchema>;
export type ApplicationEditValues = z.output<typeof applicationEditSchema>;
