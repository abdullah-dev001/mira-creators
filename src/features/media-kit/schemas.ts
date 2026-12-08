import { z } from "zod";
import { PAYOUT_METHODS } from "@/features/creators/api";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer`)
    .transform((v) => (v === "" ? null : v));

const tags = z
  .array(z.string().trim().min(1).max(30))
  .max(12, "Pick up to 12")
  .transform((v) => [...new Set(v.map((t) => t.toLowerCase()))]);

/** What the creator may change on their own creators row (P04 trigger allows only these). */
export const profileKitSchema = z.object({
  city: optionalText(60),
  niches: tags,
  content_styles: tags,
});
export type ProfileKitInput = z.input<typeof profileKitSchema>;
export type ProfileKitValues = z.output<typeof profileKitSchema>;

/** creator_private fields the creator may change (phone, email, payout). */
export const privateSchema = z.object({
  phone: optionalText(30),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email")
    .transform((v) => (v === "" ? null : v)),
  payout_method: z
    .union([z.enum(PAYOUT_METHODS), z.literal("")])
    .transform((v) => (v === "" ? null : v)),
  payout_title: optionalText(120),
  payout_number: optionalText(60),
  payout_bank: optionalText(80),
});
export type PrivateInput = z.input<typeof privateSchema>;
export type PrivateValues = z.output<typeof privateSchema>;

/** Public kit settings. Free text must not carry the creator code (it would undo the anonymity). */
const CODE_LIKE = /(^|[^a-z0-9])[a-z]{2}\s*[-–—_.]\s*\d{2,}(\D|$)/i;
const kitText = (max: number) =>
  optionalText(max).refine(
    (v) => v === null || !CODE_LIKE.test(v),
    "Leave out your Mira code (like LH-07).",
  );

export const kitSchema = z.object({
  enabled: z.boolean(),
  display_name: kitText(60),
  headline: kitText(160),
  contact_line: kitText(160),
  show_city: z.boolean(),
  show_niches: z.boolean(),
  show_styles: z.boolean(),
  show_platforms: z.boolean(),
  show_tier: z.boolean(),
  show_followers: z.boolean(),
  show_engagement: z.boolean(),
  show_audience: z.boolean(),
});
export type KitInput = z.input<typeof kitSchema>;
export type KitValues = z.output<typeof kitSchema>;
