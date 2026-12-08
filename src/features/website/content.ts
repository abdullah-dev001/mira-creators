import {
  AppWindow,
  Bot,
  CalendarDays,
  Globe,
  ShoppingBag,
  Smartphone,
  Users,
  type LucideIcon,
} from "lucide-react";

export const NAV_LINKS = [
  { href: "/#services", label: "Services" },
  { href: "/#creators", label: "Creators" },
  { href: "/#how", label: "How it works" },
  { href: "/#platform", label: "Platform" },
] as const;

export const CATEGORIES = ["Lawn", "Pret", "Formal", "Skincare", "Makeup", "Fragrance"] as const;

export type ServiceSlug =
  | "influencer-marketing"
  | "social-media-management"
  | "ugc-videos"
  | "ai-automation"
  | "shopify-store-setup"
  | "web-development"
  | "app-development";

export type Service = {
  slug: ServiceSlug;
  icon: LucideIcon;
  title: string;
  description: string;
  bullets: [string, string, string];
};

export const CORE_SERVICES: Service[] = [
  {
    icon: Users,
    slug: "influencer-marketing",
    title: "Influencer Marketing",
    description:
      "The right nano and micro creators for your collection: shortlist, briefs, content checks, posting and a report with real numbers.",
    bullets: [
      "Vetted shortlist you approve",
      "Every draft checked before it posts",
      "A promo code per creator, sales in the report",
    ],
  },
  {
    icon: CalendarDays,
    slug: "social-media-management",
    title: "Social Media Management",
    description:
      "A monthly content calendar, designs, reels, captions, replies to comments and DMs, and a report every month.",
    bullets: [
      "Monthly content calendar",
      "Reels, designs and captions",
      "Replies and a monthly report",
    ],
  },
  {
    icon: Smartphone,
    slug: "ugc-videos",
    title: "UGC Videos",
    description:
      "Ad-ready videos from real people: try-ons, GRWM and routines, with scripts, hooks and edits for your Meta and TikTok ads.",
    bullets: [
      "Scripts and hooks written for you",
      "Edited, ad-ready cuts",
      "Usage rights for your ads",
    ],
  },
];

export const MORE_SERVICES: Service[] = [
  {
    icon: Bot,
    slug: "ai-automation",
    title: "AI Automation",
    description: "DM and WhatsApp bots, COD order confirmation.",
    bullets: ["Instagram DM auto-replies", "WhatsApp order confirmation", "Order follow-ups"],
  },
  {
    icon: ShoppingBag,
    slug: "shopify-store-setup",
    title: "Shopify Store Setup",
    description: "Themes, COD, couriers and speed.",
    bullets: ["Theme and product setup", "Payments and cash on delivery", "Courier integration"],
  },
  {
    icon: Globe,
    slug: "web-development",
    title: "Web Development",
    description: "Launch pages, lookbooks, brand sites.",
    bullets: ["Collection launch pages", "Digital lookbooks", "Fast brand websites"],
  },
  {
    icon: AppWindow,
    slug: "app-development",
    title: "App Development",
    description: "For brands with many repeat customers.",
    bullets: ["iOS and Android apps", "Loyalty and repeat orders", "Alerts for new drops"],
  },
];

export const STEPS = [
  { title: "Brief", text: "Your product, audience, budget range and launch date." },
  {
    title: "Shortlist",
    text: "Vetted creators, shown anonymized. You approve who joins the campaign.",
  },
  {
    title: "Creators post",
    text: "You approve every draft first. Posts go live on the dates agreed.",
  },
  { title: "Report", text: "Views, engagement and promo-code sales, per creator." },
] as const;

export type CreatorPlatform = "instagram" | "tiktok" | "youtube";

export const SAMPLE_CREATORS = [
  {
    code: "LH-07",
    niche: "Lawn & styling",
    city: "Lahore",
    followers: "25K–50K",
    engagement: "5.2%",
    platform: "instagram" as CreatorPlatform,
  },
  {
    code: "KH-12",
    niche: "Skincare routines",
    city: "Karachi",
    followers: "10K–25K",
    engagement: "6.8%",
    platform: "tiktok" as CreatorPlatform,
  },
  {
    code: "IS-03",
    niche: "GRWM & Eid looks",
    city: "Islamabad",
    followers: "50K–100K",
    engagement: "4.1%",
    platform: "youtube" as CreatorPlatform,
  },
  {
    code: "LH-21",
    niche: "UGC & try-ons",
    city: "Lahore",
    followers: "5K–10K",
    engagement: "7.4%",
    platform: "instagram" as CreatorPlatform,
  },
] as const;

export const WHY_POINTS = [
  {
    title: "Clear fees",
    text: "Creator fees and our fee are separate lines on every proposal. No hidden markup.",
  },
  {
    title: "Vetted creators",
    text: "Checked for real engagement, genuine comments, audience % women and cities.",
  },
  {
    title: "One dashboard",
    text: "Approvals, drafts, reports and invoices in one place, free with every campaign.",
  },
  {
    title: "Sales, not only views",
    text: "Each creator gets a promo code, so your report shows what sold.",
  },
  {
    title: "Lawn & skincare only",
    text: "We know the season: Eid, lawn launches, wedding and winter edits.",
  },
] as const;

export const ALL_SERVICES: Service[] = [...CORE_SERVICES, ...MORE_SERVICES];

export function findService(slug: string | undefined) {
  return ALL_SERVICES.find((s) => s.slug === slug);
}

export const PLATFORM_LABEL: Record<CreatorPlatform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};
