import { SERVICE_OPTIONS } from "@/features/website/forms/shared";
import type { Lead } from "./api";

/** "+923001234567" → wa.me link. Anything else gets no link. */
export function whatsappHref(phone: string | null) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return /^923\d{9}$/.test(digits) ? `https://wa.me/${digits}` : null;
}

const handlePattern = /^[A-Za-z0-9._]{2,30}$/;
export const instagramHref = (h: string | null) =>
  h && handlePattern.test(h) ? `https://www.instagram.com/${encodeURIComponent(h)}/` : null;
export const tiktokHref = (h: string | null) =>
  h && handlePattern.test(h) ? `https://www.tiktok.com/@${encodeURIComponent(h)}` : null;

export const serviceLabel = (key: Lead["service_key"]) =>
  SERVICE_OPTIONS.find((s) => s.key === key)?.label ?? null;

export const SOURCE_LABEL: Record<string, string> = {
  website_brief: "Website brief",
  locked_service: "Locked service",
  creator_referral: "Creator referral",
  whatsapp: "WhatsApp",
  manual: "Manual",
};
