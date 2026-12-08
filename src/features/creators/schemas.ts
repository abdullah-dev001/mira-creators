import { z } from "zod";
import { optionalText } from "@/features/brands/schemas";
import { CREATOR_STATUSES, PAYOUT_METHODS, PLATFORMS, TIERS } from "./api";

const optionalNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (Number.isFinite(Number(v)) && +v >= min && +v <= max), message)
    .transform((v) => (v === "" ? null : Number(v)));

/** "Lahore, Karachi" → ["Lahore", "Karachi"] */
const list = (max: number) =>
  z
    .string()
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .refine((v) => v.length <= max, `At most ${max}`)
    .refine((v) => v.every((s) => s.length <= 40), "Keep each under 40 characters");

const optionalEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.enum(values), z.literal("")]).transform((v) => (v === "" ? null : v));

/** The card "Visible to brands". */
export const creatorSchema = z.object({
  city: optionalText(80),
  niches: z.array(z.string()).max(12),
  platforms: z.array(z.enum(PLATFORMS as [string, ...string[]])).max(5),
  tier: optionalEnum(TIERS),
  follower_range: optionalText(40),
  engagement_rate: optionalNumber(0, 100, "Enter a number from 0 to 100"),
  audience_women_pct: optionalNumber(0, 100, "Enter a number from 0 to 100").refine(
    (v) => v === null || Number.isInteger(v),
    "Use a whole number",
  ),
  audience_top_cities: list(10),
  content_styles: list(12),
  vetted: z.boolean(),
  status: z.enum(CREATOR_STATUSES),
});
export type CreatorFormInput = z.input<typeof creatorSchema>;
export type CreatorFormValues = z.output<typeof creatorSchema>;

const followers = optionalNumber(0, 1_000_000_000, "Enter a whole number").refine(
  (v) => v === null || Number.isInteger(v),
  "Enter a whole number",
);

/** The card "Private — admin only". Flattened jsonb fields are rebuilt in toPrivatePatch(). */
export const creatorPrivateSchema = z.object({
  legal_name: optionalText(120),
  instagram_handle: optionalText(60),
  tiktok_handle: optionalText(60),
  youtube_url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Use a full link starting with https://")
    .transform((v) => (v === "" ? null : v)),
  followers_instagram: followers,
  followers_tiktok: followers,
  followers_youtube: followers,
  phone: optionalText(30),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email")
    .transform((v) => (v === "" ? null : v)),
  payout_method: optionalEnum(PAYOUT_METHODS),
  payout_title: optionalText(120),
  payout_number: optionalText(60),
  payout_bank: optionalText(80),
  cnic_last4: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}$/.test(v), "4 digits")
    .transform((v) => (v === "" ? null : v)),
});
export type CreatorPrivateInput = z.input<typeof creatorPrivateSchema>;
export type CreatorPrivateValues = z.output<typeof creatorPrivateSchema>;

const compact = (o: Record<string, string | number | null>) => {
  const entries = Object.entries(o).filter(([, v]) => v !== null);
  return entries.length ? Object.fromEntries(entries) : null;
};

export function toPrivatePatch(v: CreatorPrivateValues) {
  const {
    followers_instagram,
    followers_tiktok,
    followers_youtube,
    payout_title,
    payout_number,
    payout_bank,
    ...rest
  } = v;
  return {
    ...rest,
    followers_exact: compact({
      instagram: followers_instagram,
      tiktok: followers_tiktok,
      youtube: followers_youtube,
    }),
    payout_account: compact({
      account_title: payout_title,
      account_number: payout_number,
      bank_name: payout_bank,
    }),
  };
}

/** The card "Mira only" (creator_admin): never readable by the creator. */
export const creatorAdminSchema = z.object({
  rating: optionalEnum(["1", "2", "3", "4", "5"] as const).transform((v) =>
    v === null ? null : Number(v),
  ),
  admin_notes: optionalText(8000),
});
export type CreatorAdminInput = z.input<typeof creatorAdminSchema>;
export type CreatorAdminValues = z.output<typeof creatorAdminSchema>;
