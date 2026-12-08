import { z } from "zod";
import type { ServiceKey } from "@/features/services/api";
import { formatPKR } from "@/lib/format";

// Service-specific brief fields, stored in projects.brief. One definition drives the wizard form,
// the zod schema and the read-only view.

type FieldType = "text" | "textarea" | "number" | "list" | "date" | "platforms";
export type BriefField = { name: string; label: string; type: FieldType; hint?: string };

export const PLATFORMS = ["instagram", "tiktok", "youtube", "facebook", "other"] as const;

const influencer: BriefField[] = [
  { name: "product", label: "Product", type: "text" },
  { name: "goal", label: "Goal", type: "textarea" },
  { name: "audience", label: "Audience", type: "textarea" },
  { name: "cities", label: "Cities", type: "list", hint: "Separate with commas." },
  { name: "platforms", label: "Platforms", type: "platforms" },
  { name: "creator_count", label: "Number of creators", type: "number" },
  { name: "creator_budget", label: "Budget for creator fees (PKR)", type: "number" },
  { name: "launch_date", label: "Launch date", type: "date" },
  { name: "dos", label: "Do's", type: "textarea" },
  { name: "donts", label: "Don'ts", type: "textarea" },
];
const smm: BriefField[] = [
  { name: "platforms", label: "Platforms", type: "platforms" },
  { name: "posts_per_month", label: "Posts per month", type: "number" },
  { name: "reels_per_month", label: "Reels per month", type: "number" },
  { name: "tone", label: "Tone", type: "text" },
  { name: "competitors", label: "Competitors", type: "list", hint: "Separate with commas." },
  { name: "monthly_theme", label: "Monthly theme", type: "text" },
];
const ugc: BriefField[] = [
  { name: "product", label: "Product", type: "text" },
  { name: "video_count", label: "Number of videos", type: "number" },
  { name: "video_length", label: "Video length", type: "text", hint: "For example 15–30 s." },
  { name: "hooks", label: "Hooks / angles", type: "textarea" },
  { name: "usage_rights", label: "Usage rights period", type: "text", hint: "For example 6 months." },
];
const tech: BriefField[] = [
  { name: "scope", label: "Scope summary", type: "textarea" },
  { name: "features", label: "Pages / features", type: "list", hint: "One per line." },
  { name: "links", label: "Links", type: "list", hint: "One per line." },
  { name: "deadline", label: "Deadline", type: "date" },
];

export const BRIEF_FIELDS: Record<ServiceKey, BriefField[]> = {
  influencer,
  smm,
  ugc,
  ai_automation: tech,
  shopify: tech,
  web_dev: tech,
  app_dev: tech,
};

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);

function fieldSchema(field: BriefField) {
  switch (field.type) {
    case "text":
      return text(200).optional();
    case "textarea":
      return text(2000).optional();
    case "date":
      return z.iso.date("Pick a date.").optional();
    case "number":
      return z.number().int("Whole numbers only.").min(0).max(1_000_000_000).optional();
    case "platforms":
      return z.array(z.enum(PLATFORMS)).max(PLATFORMS.length).optional();
    case "list":
      return z.array(text(300)).max(30, "At most 30 items.").optional();
  }
}

/** zod schema for one service's brief. Unknown keys are dropped. */
export function briefSchema(service: ServiceKey) {
  return z.object(
    Object.fromEntries(BRIEF_FIELDS[service].map((f) => [f.name, fieldSchema(f)])),
  );
}

export type BriefValues = Record<string, unknown>;
/** The wizard keeps every field as text (platforms as a list) until it is parsed. */
export type BriefDraft = Record<string, string | string[]>;

/** Form text → typed brief, empty fields left out. Returns zod issues by field name. */
export function parseBrief(service: ServiceKey, draft: BriefDraft) {
  const raw: BriefValues = {};
  for (const field of BRIEF_FIELDS[service]) {
    const value = draft[field.name];
    if (field.type === "platforms") {
      if (Array.isArray(value) && value.length) raw[field.name] = value;
      continue;
    }
    const str = typeof value === "string" ? value.trim() : "";
    if (!str) continue;
    if (field.type === "number") raw[field.name] = Number(str.replace(/[,\s]/g, ""));
    else if (field.type === "list")
      raw[field.name] = str
        .split(field.hint?.includes("line") ? /\n/ : /[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
    else raw[field.name] = str;
  }
  const result = briefSchema(service).safeParse(raw);
  if (result.success) return { ok: true as const, brief: result.data as BriefValues };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0]);
    errors[key] ??= issue.message;
  }
  return { ok: false as const, errors };
}

/** Typed brief → readable text for the Overview tab. */
export function briefEntries(service: ServiceKey, brief: unknown) {
  const values = (brief && typeof brief === "object" ? brief : {}) as BriefValues;
  return BRIEF_FIELDS[service].flatMap((field) => {
    const value = values[field.name];
    if (value === undefined || value === null || value === "") return [];
    const shown = Array.isArray(value)
      ? value.map(String).join(field.type === "platforms" || field.type === "list" ? ", " : "")
      : field.type === "number" && field.name === "creator_budget"
        ? formatPKR(Number(value))
        : String(value);
    return shown ? [{ field, value: shown }] : [];
  });
}
