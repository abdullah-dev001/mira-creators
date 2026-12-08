import type { ServiceKey } from "./api";

/** Locked-card copy when admin has not written a teaser for this brand. No prices (rule 11). */
export const FALLBACK_TEASER: Record<ServiceKey, { headline: string; body: string; cta: string }> =
  {
    influencer: {
      headline: "Influencer Marketing",
      body: "Vetted creators for your next launch, managed end to end by Mira.",
      cta: "Request a quote",
    },
    smm: {
      headline: "Social Media",
      body: "Your pages planned, posted and answered every day.",
      cta: "Request a quote",
    },
    ugc: {
      headline: "UGC Ads",
      body: "Turn your best creator videos into ads for Meta and TikTok.",
      cta: "Request a quote",
    },
    ai_automation: {
      headline: "AI DM Bot",
      body: "Answer DMs and WhatsApp questions in seconds, day and night.",
      cta: "See a demo",
    },
    shopify: {
      headline: "Store Care",
      body: "A faster store and an easier checkout for campaign visitors.",
      cta: "Request a quote",
    },
    web_dev: {
      headline: "Website",
      body: "A fast, simple website that matches your brand.",
      cta: "Request a quote",
    },
    app_dev: {
      headline: "Mobile App",
      body: "An app for loyalty, orders or bookings.",
      cta: "Request a quote",
    },
  };

export const ALREADY_REQUESTED = "Already requested. We'll message you within a day.";
export const REQUEST_SENT = "We'll message you within a day.";
