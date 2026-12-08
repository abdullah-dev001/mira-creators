import { z } from "zod";
import { BRAND_STATUSES, INDUSTRIES } from "./api";

/** Optional text: trimmed, "" saved as null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .transform((v) => (v === "" ? null : v));

const optionalUrl = z
  .string()
  .trim()
  .max(300, "Keep it under 300 characters")
  .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Use a full link starting with https://")
  .transform((v) => (v === "" ? null : v));

export const brandSchema = z.object({
  name: z.string().trim().min(1, "Enter the brand name").max(120, "Keep it under 120 characters"),
  industry: z.union([z.enum(INDUSTRIES), z.literal("")]).transform((v) => (v === "" ? null : v)),
  city: optionalText(80),
  website: optionalUrl,
  instagram_url: optionalUrl,
  status: z.enum(BRAND_STATUSES),
});
export type BrandFormInput = z.input<typeof brandSchema>;
export type BrandFormValues = z.output<typeof brandSchema>;

export const brandNotesSchema = z.object({ notes_internal: optionalText(8000) });
export type BrandNotesInput = z.input<typeof brandNotesSchema>;
export type BrandNotesValues = z.output<typeof brandNotesSchema>;
