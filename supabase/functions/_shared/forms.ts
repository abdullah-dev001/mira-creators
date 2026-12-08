// Form rules shared by the website (Vite) and the edge functions (Deno): one source of truth.
// Only imports `zod`, which both sides resolve (node_modules / deno.json import map).
import { z } from "zod";

export const SERVICE_OPTIONS = [
  { key: "influencer", label: "Influencer marketing" },
  { key: "smm", label: "Social media management" },
  { key: "ugc", label: "UGC videos" },
  { key: "ai_automation", label: "AI automation" },
  { key: "shopify", label: "Shopify store setup" },
  { key: "web_dev", label: "Web development" },
  { key: "app_dev", label: "App development" },
] as const;
const SERVICE_KEYS = ["influencer", "smm", "ugc", "ai_automation", "shopify", "web_dev", "app_dev"] as const;
export type ServiceKey = (typeof SERVICE_KEYS)[number];

export const BUDGET_RANGES = [
  "Under PKR 100,000",
  "PKR 100,000 – 300,000",
  "PKR 300,000 – 700,000",
  "Over PKR 700,000",
  "Not sure yet",
] as const;

export const TIMELINES = [
  "Within 2 weeks",
  "This month",
  "In 1–3 months",
  "Not decided yet",
] as const;

export const FOLLOWER_RANGES = [
  "Under 5k",
  "5k – 10k",
  "10k – 50k",
  "50k – 100k",
  "Over 100k",
] as const;

export const NICHES = [
  "Lawn & pret",
  "Formal & bridal",
  "Skincare",
  "Makeup",
  "Fragrance",
  "Lifestyle",
  "Modest fashion",
  "Other",
] as const;

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

/** Pakistani mobile number in any common spelling → "+923XXXXXXXXX", or null. */
export function normalizePkWhatsapp(raw: string): string | null {
  const compact = raw.replace(/[\s\-().]/g, "");
  const match = compact.match(/^(?:\+92|0092|92|0)?(3\d{9})$/);
  return match ? `+92${match[1]}` : null;
}

/** "@name", "instagram.com/name/", "https://www.tiktok.com/@name?x=1" → "name", or null. */
export function normalizeHandle(raw: string): string | null {
  const handle = raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.|m\.)?(instagram\.com|tiktok\.com)\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
  return /^[A-Za-z0-9._]{2,30}$/.test(handle) ? handle : null;
}

const tooLong = (max: number) => `Keep it under ${max} characters`;
const blankToUndefined = (v: string) => (v === "" ? undefined : v);

const optionalText = (max: number) =>
  z.string().trim().max(max, tooLong(max)).optional().default("").transform(blankToUndefined);

const optionalChoice = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.literal(""), z.enum(values)])
    .optional()
    .default("")
    .transform((v) => (v === "" ? undefined : (v as T[number])));

const requiredText = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, tooLong(max));

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email").max(254, tooLong(254)));

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, tooLong(254))
  .optional()
  .default("")
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email")
  .transform(blankToUndefined);

const whatsapp = z
  .string()
  .max(30, "Enter a Pakistani WhatsApp number, e.g. 0300 1234567")
  .transform((v, ctx) => {
    const n = normalizePkWhatsapp(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a Pakistani WhatsApp number, e.g. 0300 1234567" });
      return z.NEVER;
    }
    return n;
  });

const handle = (site: string) =>
  z
    .string()
    .max(120, tooLong(120))
    .optional()
    .default("")
    .transform((v, ctx) => {
      if (v.trim() === "") return undefined;
      const h = normalizeHandle(v);
      if (!h) {
        ctx.addIssue({ code: "custom", message: `Enter your ${site} username, e.g. @yourname` });
        return z.NEVER;
      }
      return h;
    });

export const briefSchema = z.object({
  name: requiredText(2, 120, "Enter your name"),
  company: requiredText(1, 120, "Enter your brand name"),
  email,
  phone: whatsapp,
  service_key: optionalChoice(SERVICE_KEYS),
  budget_range: optionalChoice(BUDGET_RANGES),
  launch_date: optionalChoice(TIMELINES),
  message: optionalText(2000),
});
export type BriefInput = z.input<typeof briefSchema>;
export type BriefValues = z.output<typeof briefSchema>;

export const creatorApplicationSchema = z
  .object({
    full_name: requiredText(2, 120, "Enter your name"),
    city: requiredText(2, 80, "Enter your city"),
    instagram_handle: handle("Instagram"),
    tiktok_handle: handle("TikTok"),
    followers: z.enum(FOLLOWER_RANGES, "Pick your follower range"),
    niches: z.array(z.enum(NICHES)).min(1, "Pick at least one").max(NICHES.length),
    phone: whatsapp,
    email: optionalEmail,
    message: optionalText(1000),
  })
  .superRefine((v, ctx) => {
    if (!v.instagram_handle && !v.tiktok_handle) {
      ctx.addIssue({
        code: "custom",
        path: ["instagram_handle"],
        message: "Add your Instagram or TikTok username",
      });
    }
  });
export type CreatorApplicationInput = z.input<typeof creatorApplicationSchema>;
export type CreatorApplicationValues = z.output<typeof creatorApplicationSchema>;

/** What the website sends to both edge functions. `website` is the honeypot: humans leave it empty. */
export const envelopeSchema = z.object({
  data: z.record(z.string(), z.unknown()),
  token: z.string().min(1).max(2048),
  website: z.string().max(500).optional(),
  page: z.string().max(300).optional(),
  utm: z.partialRecord(z.enum(UTM_KEYS), z.string().max(100)).optional(),
});
export type Envelope = z.input<typeof envelopeSchema>;

/** Hard cap on the request body, checked before parsing. */
export const MAX_BODY_BYTES = 10 * 1024;

export const GENERIC_ERROR = "Something went wrong. Please try again, or message us on WhatsApp.";
export const INVALID_ERROR = "Please check the form and try again.";
export const VERIFY_ERROR = "We could not verify you are human. Please refresh the page and try again.";
