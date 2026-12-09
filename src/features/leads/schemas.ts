import { z } from "zod";
import type { ServiceKey } from "@/features/website/forms/shared";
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

const optional = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v));

/** Admin "New lead": someone who wrote on WhatsApp / called, typed in by hand. */
export const newLeadSchema = z
  .object({
    source: z.enum(["manual", "whatsapp"]),
    name: z.string().trim().min(2, "Add a name").max(120, "Keep it under 120 characters"),
    company: optional(160, "Keep it under 160 characters"),
    phone: optional(40, "Keep it under 40 characters"),
    email: z
      .string()
      .trim()
      .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email")
      .transform((v) => (v === "" ? null : v.toLowerCase())),
    city: optional(80, "Keep it under 80 characters"),
    service_key: z
      .string()
      .transform((v) => (v === "" ? null : (v as ServiceKey))),
    message: optional(4000, "Keep it under 4000 characters"),
    next_follow_up: z
      .string()
      .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date")
      .transform((v) => (v === "" ? null : v)),
  })
  .refine((v) => v.phone || v.email, { message: "Add a phone or an email", path: ["phone"] });
export type NewLeadInput = z.input<typeof newLeadSchema>;
export type NewLeadValues = z.output<typeof newLeadSchema>;
