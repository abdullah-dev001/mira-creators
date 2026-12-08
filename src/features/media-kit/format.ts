export const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const PLATFORM_NAMES: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  facebook: "Facebook",
  other: "Other",
};

export const platformsText = (list: string[] | null) =>
  list?.length ? list.map((p) => PLATFORM_NAMES[p] ?? cap(p)).join(", ") : null;

/** "4.8%"; with `band`, the range brands see on the shortlist ("4–5%"). */
export function engagementText(rate: number | null, band = false) {
  if (rate === null) return null;
  if (!band) return `${Number(rate).toFixed(1)}%`;
  const low = Math.floor(rate);
  return `${low}–${low + 1}%`;
}
