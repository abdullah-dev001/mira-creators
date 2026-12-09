import { z } from "zod";

/** Creator rate card (D-32): Mira sets it, the creator reads it. Stored in creator_private.rate_card. */
export const RATE_ITEMS = [
  ["reel", "Reel"],
  ["story_set", "Story set"],
  ["post", "Post"],
  ["ugc_video", "UGC video"],
] as const;
export type RateKey = (typeof RATE_ITEMS)[number][0];
export type RateCard = Partial<Record<RateKey, number>> & { note?: string };

const amount = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{1,9}$/.test(v.replace(/,/g, "")), "Enter the amount in PKR")
  .transform((v) => (v === "" ? undefined : Number(v.replace(/,/g, ""))));

export const rateCardSchema = z.object({
  reel: amount,
  story_set: amount,
  post: amount,
  ugc_video: amount,
  note: z.string().trim().max(300, "Keep the note under 300 characters"),
});
export type RateCardInput = z.input<typeof rateCardSchema>;
export type RateCardValues = z.output<typeof rateCardSchema>;

/** Reads whatever is stored; ignores anything that is not a number / short text. */
export function parseRateCard(json: unknown): RateCard {
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  const src = json as Record<string, unknown>;
  const out: RateCard = {};
  for (const [key] of RATE_ITEMS) {
    const v = src[key];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[key] = v;
  }
  if (typeof src.note === "string" && src.note.trim()) out.note = src.note.trim().slice(0, 300);
  return out;
}

/** Form values → the json to store (null when empty). */
export function toRateCard(v: RateCardValues): RateCard | null {
  const out: RateCard = {};
  for (const [key] of RATE_ITEMS) if (v[key] !== undefined) out[key] = v[key];
  if (v.note) out.note = v.note;
  return Object.keys(out).length ? out : null;
}
