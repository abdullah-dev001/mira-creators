import type { ServiceSlug } from "./content";

/**
 * Copy for the 7 service pages. No prices, packages or fee percentages anywhere (CLAUDE.md rule 11).
 * Timelines are typical, not promises: review them before launch.
 */
export type Item = { title: string; text: string };
export type Step = { when: string; title: string; text: string };

export type ServicePageContent = {
  metaDescription: string;
  lead: string;
  /** Three short facts shown beside the hero: [label, value]. */
  facts: [string, string][];
  handle: Item[];
  processTitle: string;
  process: Step[];
  forWhoTitle: string;
  forWho: Item[];
  deliverablesTitle: string;
  deliverables: string[];
  niche: Item[];
  reportTitle: string;
  reportIntro: string;
  report: string[];
  pairsWith: ServiceSlug[];
  ctaTitle: string;
};

export const SERVICE_PAGES: Record<ServiceSlug, ServicePageContent> = {
  "influencer-marketing": {
    metaDescription:
      "Influencer marketing for lawn, pret and skincare brands in Pakistan: vetted nano and micro creators, approved drafts, promo codes and a report with real sales.",
    lead: "We find the creators whose audience is your customer, run the campaign end to end, and show you what it sold. You give the budget and the approvals. We do the rest.",
    facts: [
      ["Timeline", "About three weeks, brief to report"],
      ["Creators", "Nano and micro, vetted by us"],
      ["You approve", "The shortlist and every draft"],
    ],
    handle: [
      {
        title: "Creator shortlist",
        text: "Nano and micro creators matched to your audience, city and niche.",
      },
      {
        title: "Engagement checks",
        text: "Fake followers, audience location and past brand work, checked first.",
      },
      {
        title: "Rates and agreements",
        text: "Fees agreed, deliverables and dates in writing with every creator.",
      },
      {
        title: "Briefs and shipping",
        text: "Key points, do's and don'ts, promo codes, and your product delivered.",
      },
      {
        title: "Content review",
        text: "Every draft checked by us, then approved by you, before it goes live.",
      },
      {
        title: "Tracking and report",
        text: "Views, reach, engagement and code sales per creator, on your dashboard.",
      },
    ],
    processTitle: "From brief to report, about three weeks.",
    process: [
      {
        when: "Days 1–3",
        title: "Brief and proposal",
        text: "Goal, audience, budget, launch date. A proposal with creator and agency fees shown apart.",
      },
      {
        when: "Days 4–7",
        title: "Shortlist and approval",
        text: "You review creator profiles on the dashboard and approve the ones you like.",
      },
      {
        when: "Days 7–16",
        title: "Briefs, product, drafts",
        text: "Creators get briefs and product, then send drafts for review.",
      },
      {
        when: "Days 16–30",
        title: "Live and report",
        text: "Posts go live on schedule. Seven days later, the report lands on your dashboard.",
      },
    ],
    forWhoTitle: "The creators we use",
    forWho: [
      { title: "Nano · 1K–10K followers", text: "Product seeding and honest reviews." },
      { title: "Micro · 10K–100K followers", text: "Launches with reach and trust." },
      { title: "Macro · 100K–1M followers", text: "Big launches and awareness." },
    ],
    deliverablesTitle: "Content and deal types",
    deliverables: [
      "Try-on reels",
      "GRWM",
      "Skincare routines",
      "Unboxing",
      "Story sets",
      "Collab posts",
      "Paid posts",
      "Gifting (PR box)",
      "Affiliate codes",
      "Brand ambassadors",
    ],
    niche: [
      {
        title: "Lawn launches",
        text: "Teasers before launch day, try-on reels on the day, Eid looks after. Planned four to six weeks ahead.",
      },
      {
        title: "Skincare routines",
        text: "Creators use the product for two to four weeks and share honest updates. No false claims.",
      },
      {
        title: "Sales you can trace",
        text: "Every creator gets their own promo code, so the report shows who brought the sales.",
      },
    ],
    reportTitle: "What your report shows",
    reportIntro: "Kept on your dashboard for good, with a PDF to share with your team.",
    report: [
      "Views and reach",
      "Engagement rate",
      "Cost per view",
      "Link clicks",
      "Promo code sales",
      "Best creator, next steps",
    ],
    pairsWith: ["social-media-management", "ugc-videos", "ai-automation"],
    ctaTitle: "Tell us about your next launch.",
  },

  "social-media-management": {
    metaDescription:
      "Social media management for lawn, pret and skincare brands in Pakistan: a monthly content calendar, designs, reels, captions, replies and a monthly report.",
    lead: "A steady content calendar, designed posts and reels, replies to your comments and DMs, and a report every month. One team and one voice for your brand.",
    facts: [
      ["Rhythm", "A monthly calendar you approve first"],
      ["Channels", "Instagram, Facebook and TikTok"],
      ["Report", "Every month, on your dashboard"],
    ],
    handle: [
      {
        title: "Content calendar",
        text: "A month of posts planned around your launches, sale dates and Eid.",
      },
      {
        title: "Designs and carousels",
        text: "Clean, on-brand visuals made to your colours, fonts and style.",
      },
      { title: "Reels and short video", text: "Edited reels from your footage or ours." },
      {
        title: "Captions",
        text: "Written in your brand voice, with hashtags and calls to action.",
      },
      {
        title: "Community replies",
        text: "Comments and DMs answered, with orders and complaints passed to your team.",
      },
      {
        title: "Monthly report",
        text: "What worked, what did not, and the plan for next month.",
      },
    ],
    processTitle: "Set up in a week, then a monthly rhythm.",
    process: [
      {
        when: "Days 1–5",
        title: "Audit and plan",
        text: "We review your page, products and competitors, then agree goals and brand voice.",
      },
      {
        when: "Days 5–10",
        title: "First calendar",
        text: "A month of posts planned and shared on the dashboard for your approval.",
      },
      {
        when: "Every week",
        title: "Create and post",
        text: "Designs and reels are made, approved by you, and posted on the agreed days.",
      },
      {
        when: "Every month",
        title: "Report and reset",
        text: "A report on the numbers, then the next month's calendar.",
      },
    ],
    forWhoTitle: "Who it's for",
    forWho: [
      {
        title: "Lawn and fashion brands",
        text: "Frequent drops and a feed that has to look good every day.",
      },
      {
        title: "Skincare and makeup brands",
        text: "Products that need explaining: routines, ingredients, shades.",
      },
      {
        title: "Growing brands",
        text: "No in-house social team yet, or a team that needs backup.",
      },
    ],
    deliverablesTitle: "What we make",
    deliverables: [
      "Feed posts",
      "Carousels",
      "Reels",
      "Stories",
      "Story highlights",
      "Captions",
      "Content calendar",
      "Comment replies",
      "DM replies",
      "Monthly report",
    ],
    niche: [
      {
        title: "A lawn calendar",
        text: "Teasers, launch day, restocks and Eid looks, planned weeks ahead.",
      },
      {
        title: "Skincare that teaches",
        text: "Routines, ingredients and myth-busting that build trust, with no false claims.",
      },
      {
        title: "Orders from the DMs",
        text: "Replies point customers to the right product, size or shade, and to your order link.",
      },
    ],
    reportTitle: "What your report shows",
    reportIntro: "A short monthly report on your dashboard, kept for good.",
    report: [
      "Reach and impressions",
      "Follower growth",
      "Engagement per post",
      "Best performing content",
      "Link clicks and DMs",
      "Plan for next month",
    ],
    pairsWith: ["influencer-marketing", "ugc-videos", "ai-automation"],
    ctaTitle: "Ready for a feed that runs itself?",
  },

  "ugc-videos": {
    metaDescription:
      "UGC videos for lawn, pret and skincare brands in Pakistan: try-ons, GRWM and routines with scripts, hooks and edits, ready for your Meta and TikTok ads.",
    lead: "Ad-ready videos from real people: try-ons, GRWM and routines. We write the script and the hook, the creator films, we edit, and you post it from your own accounts and ads.",
    facts: [
      ["Format", "Vertical video for Meta and TikTok ads"],
      ["Posted by", "Your brand, not the creator"],
      ["Usage rights", "Agreed in writing, ads included"],
    ],
    handle: [
      {
        title: "Script and hook",
        text: "A short script with a strong first three seconds, written for your product.",
      },
      {
        title: "Creator matching",
        text: "Someone your customer sees herself in, chosen from our vetted creators.",
      },
      {
        title: "Filming guide",
        text: "Shots, light, sound and what to show, so the footage is usable first time.",
      },
      {
        title: "Editing",
        text: "Cuts, subtitles and sound, exported ready to upload to Meta or TikTok.",
      },
      { title: "Revisions", text: "Changes to the edit until it is right for your brand." },
      {
        title: "Usage rights",
        text: "Where and for how long you can use each video, written down before filming.",
      },
    ],
    processTitle: "From idea to finished video in about three weeks.",
    process: [
      {
        when: "Days 1–3",
        title: "Brief and angles",
        text: "Your product, audience and ad goal. We suggest the angles worth testing.",
      },
      {
        when: "Days 3–8",
        title: "Scripts and creator",
        text: "You approve the scripts and the creator before anything is filmed.",
      },
      {
        when: "Days 8–15",
        title: "Filming and edit",
        text: "The creator films with your product, then we edit and add subtitles.",
      },
      {
        when: "Days 15–20",
        title: "Delivery",
        text: "Finished videos and usage rights on your dashboard. You post them.",
      },
    ],
    forWhoTitle: "Who it's for",
    forWho: [
      {
        title: "Brands running ads",
        text: "Meta or TikTok ads that need fresh creative all the time.",
      },
      {
        title: "Launches that need options",
        text: "Several hooks for one product, so you can test what works.",
      },
      {
        title: "Brands who post themselves",
        text: "Content from real people, without a creator posting it on their page.",
      },
    ],
    deliverablesTitle: "Video types",
    deliverables: [
      "Try-on videos",
      "GRWM",
      "Skincare routines",
      "Unboxing",
      "Testimonial style",
      "Problem and solution",
      "Texture and swatch close-ups",
      "Product demo",
      "Hook variations",
      "Raw footage",
    ],
    niche: [
      {
        title: "Lawn on real people",
        text: "Fabric, fall and fit shown in daylight, the way customers will see it.",
      },
      {
        title: "Honest skincare",
        text: "Real routines and texture shots, with claims we can stand behind.",
      },
      {
        title: "More hooks to test",
        text: "Several openings of the same video, so your ads team can see what stops the scroll.",
      },
    ],
    reportTitle: "What you get back",
    reportIntro: "Every file, link and usage right in one place on your dashboard.",
    report: [
      "Every finished video",
      "The script and hook used",
      "Usage rights per creator",
      "Ideas for the next round",
      "Notes on what to test first",
      "Ad results, when you share them",
    ],
    pairsWith: ["influencer-marketing", "social-media-management", "shopify-store-setup"],
    ctaTitle: "Need videos your ads can run?",
  },

  "ai-automation": {
    metaDescription:
      "AI automation for lawn, pret and skincare brands in Pakistan: Instagram DM and WhatsApp bots, cash on delivery order confirmation and follow-ups.",
    lead: "Bots and automatic replies for the messages your team answers all day: DMs, WhatsApp, order confirmations and follow-ups. Set up once, tuned on your real customer questions.",
    facts: [
      ["Channels", "Instagram DMs and WhatsApp"],
      ["Timeline", "Live in about two weeks"],
      ["Control", "Your team can take over any chat"],
    ],
    handle: [
      {
        title: "Question mapping",
        text: "We read your recent messages and list what customers really ask.",
      },
      {
        title: "DM auto-replies",
        text: "Instant answers on Instagram for availability, sizes, delivery and shades.",
      },
      {
        title: "WhatsApp replies",
        text: "The same answers on WhatsApp, in English or Roman Urdu.",
      },
      {
        title: "COD confirmation",
        text: "Cash on delivery orders confirmed with the customer before dispatch.",
      },
      {
        title: "Order follow-ups",
        text: "Updates and nudges after an order, so customers are not left guessing.",
      },
      {
        title: "Handover to your team",
        text: "Anything the bot cannot answer goes to a person, with the chat attached.",
      },
    ],
    processTitle: "From message pile to live bot in about two weeks.",
    process: [
      {
        when: "Days 1–3",
        title: "Audit your messages",
        text: "We study your DMs and chats and pick the questions worth automating.",
      },
      {
        when: "Days 3–8",
        title: "Build the flows",
        text: "Replies and order steps written in your voice, shared for your approval.",
      },
      {
        when: "Days 8–12",
        title: "Test with your team",
        text: "Your team tries it, and we fix wrong or awkward answers.",
      },
      {
        when: "Day 12 onward",
        title: "Go live and tune",
        text: "We watch the first weeks of real chats and improve the answers.",
      },
    ],
    forWhoTitle: "Who it's for",
    forWho: [
      {
        title: "Busy inboxes",
        text: "Hundreds of messages a week, most of them the same few questions.",
      },
      {
        title: "Cash on delivery sellers",
        text: "Orders that need a confirmation before the parcel leaves.",
      },
      {
        title: "Teams losing sales to slow replies",
        text: "Customers who message once and buy elsewhere if nobody answers.",
      },
    ],
    deliverablesTitle: "What we can automate",
    deliverables: [
      "Instagram DM bot",
      "WhatsApp auto-replies",
      "Order confirmation",
      "COD verification",
      "Delivery updates",
      "Restock alerts",
      "Size and shade help",
      "Abandoned order follow-up",
      "Complaint routing",
      "Human handover",
    ],
    niche: [
      {
        title: "Launch day floods",
        text: "Launch day brings a wave of “is it available?” and “which size?” A bot answers the common ones at once.",
      },
      {
        title: "Fewer returned parcels",
        text: "Confirm cash on delivery orders on WhatsApp before dispatch.",
      },
      {
        title: "Skincare guidance",
        text: "Help customers choose by skin type, with answers you wrote and no medical claims.",
      },
    ],
    reportTitle: "What your report shows",
    reportIntro: "A monthly summary of what the automation did, so you can see it paying off.",
    report: [
      "Messages answered automatically",
      "The most asked questions",
      "Orders confirmed",
      "Chats handed to your team",
      "Questions the bot missed",
      "Fixes for next month",
    ],
    pairsWith: ["shopify-store-setup", "social-media-management", "web-development"],
    ctaTitle: "Tired of answering the same message?",
  },

  "shopify-store-setup": {
    metaDescription:
      "Shopify store setup for lawn, pret and skincare brands in Pakistan: a fast theme, products, cash on delivery, couriers and training for your team.",
    lead: "A fast, clean Shopify store set up for how customers in Pakistan buy: cash on delivery, local couriers and a checkout that works well on a phone.",
    facts: [
      ["Timeline", "About two to three weeks"],
      ["Platform", "Shopify, with a theme tuned to your brand"],
      ["Handover", "Training and a written guide"],
    ],
    handle: [
      {
        title: "Theme setup",
        text: "A Shopify theme set up in your colours, fonts and layout, built for mobile first.",
      },
      {
        title: "Products and collections",
        text: "Your catalogue loaded with photos, variants, sizes and descriptions.",
      },
      {
        title: "Payments and COD",
        text: "Cash on delivery and online payment options set up and tested.",
      },
      {
        title: "Couriers and shipping",
        text: "Courier connection and delivery rules by city.",
      },
      {
        title: "Speed and mobile",
        text: "Image sizes, apps and layout checked so pages open fast on a phone.",
      },
      {
        title: "Training",
        text: "Your team learns to add products, run discounts and manage orders.",
      },
    ],
    processTitle: "From plan to live store in about three weeks.",
    process: [
      {
        when: "Days 1–3",
        title: "Plan and access",
        text: "Your products, policies and brand files. We agree what the store needs.",
      },
      {
        when: "Days 3–10",
        title: "Build",
        text: "Theme, collections, products and checkout set up on a preview you can open.",
      },
      {
        when: "Days 10–14",
        title: "Test orders",
        text: "Test orders through COD, payments and couriers, then fixes.",
      },
      {
        when: "Days 14–18",
        title: "Launch and handover",
        text: "The store goes live and your team gets training and a guide.",
      },
    ],
    forWhoTitle: "Who it's for",
    forWho: [
      {
        title: "Instagram-first brands",
        text: "Selling through DMs and WhatsApp, ready for a proper store.",
      },
      {
        title: "Brands outgrowing a basic site",
        text: "A slow or hard-to-manage site that loses customers at checkout.",
      },
      {
        title: "New lines and launches",
        text: "A fresh store for a new label, lawn season or skincare range.",
      },
    ],
    deliverablesTitle: "What we set up",
    deliverables: [
      "Theme setup",
      "Product upload",
      "Collections",
      "Size guides",
      "COD checkout",
      "Courier rules",
      "Discount codes",
      "Analytics and pixels",
      "Policy pages",
      "Team training",
    ],
    niche: [
      {
        title: "Lawn drops",
        text: "Size guides, fabric details and collection pages that handle a big drop.",
      },
      {
        title: "Skincare ranges",
        text: "Ingredient lists, routine bundles and skin-type guidance on the product page.",
      },
      {
        title: "Traceable sales",
        text: "Promo codes and tracking set up, so influencer sales show in your report.",
      },
    ],
    reportTitle: "What you get at handover",
    reportIntro: "Everything you need to run the store, written down and kept on your dashboard.",
    report: [
      "Store link and admin access",
      "A launch checklist",
      "Test order results",
      "A speed check",
      "Promo code and tracking setup",
      "Training notes for your team",
    ],
    pairsWith: ["web-development", "ai-automation", "influencer-marketing"],
    ctaTitle: "Ready to sell from a real store?",
  },

  "web-development": {
    metaDescription:
      "Web development for lawn, pret and skincare brands in Pakistan: brand websites, launch pages and lookbooks that load fast on a phone.",
    lead: "Brand websites, launch pages and digital lookbooks that open fast on a phone and are easy for your team to update.",
    facts: [
      ["Timeline", "One to three weeks, depending on size"],
      ["Built for", "Phones first, then desktop"],
      ["Handover", "Source files and a short guide"],
    ],
    handle: [
      {
        title: "Design",
        text: "Layouts in your brand style, shown as a preview before we build.",
      },
      { title: "Build", text: "Fast, clean code with no heavy plugins slowing the page." },
      {
        title: "Content setup",
        text: "Your copy and photos laid out properly, with sizes and formats optimised.",
      },
      {
        title: "Search and sharing",
        text: "Page titles, descriptions, link previews and a sitemap, so you look right on Google and WhatsApp.",
      },
      {
        title: "Domain and hosting",
        text: "Your domain connected and the site live on fast hosting.",
      },
      { title: "After launch", text: "Small changes and fixes in the first weeks after launch." },
    ],
    processTitle: "From brief to live site in two to three weeks.",
    process: [
      {
        when: "Days 1–3",
        title: "Brief and sitemap",
        text: "Pages, goals and content. We agree what the site needs and what it does not.",
      },
      {
        when: "Days 3–7",
        title: "Design preview",
        text: "You see the design on a phone and a laptop and tell us what to change.",
      },
      {
        when: "Days 7–14",
        title: "Build and review",
        text: "We build the pages and you review a live preview link.",
      },
      {
        when: "Days 14–18",
        title: "Launch",
        text: "Domain connected, site live, and a short guide for your team.",
      },
    ],
    forWhoTitle: "Who it's for",
    forWho: [
      {
        title: "Collection launches",
        text: "A page that builds buzz before the drop and sells on the day.",
      },
      {
        title: "Skincare brands",
        text: "Room to tell the ingredient and routine story that a store page cannot.",
      },
      {
        title: "Brands that need more than a store",
        text: "A home for your story, lookbooks, stockists and press.",
      },
    ],
    deliverablesTitle: "What we build",
    deliverables: [
      "Brand website",
      "Collection launch page",
      "Digital lookbook",
      "Ad landing page",
      "Ingredient pages",
      "Store locator",
      "Contact and brief forms",
      "WhatsApp buttons",
      "Blog",
      "Link previews",
    ],
    niche: [
      {
        title: "Launch pages",
        text: "A countdown, a teaser, then the full collection, all on the same link.",
      },
      {
        title: "Lookbooks",
        text: "Scroll-friendly lookbooks that show each design and link to your store.",
      },
      {
        title: "Ad landing pages",
        text: "One focused page for a Meta or TikTok campaign, with an order or WhatsApp button.",
      },
    ],
    reportTitle: "What you get at handover",
    reportIntro: "The finished site and everything needed to keep it running.",
    report: [
      "The live site",
      "A speed check",
      "A link preview check",
      "Analytics set up",
      "Source files",
      "A short guide for your team",
    ],
    pairsWith: ["shopify-store-setup", "ai-automation", "app-development"],
    ctaTitle: "Need a site that looks like your brand?",
  },

  "app-development": {
    metaDescription:
      "App development for fashion and skincare brands in Pakistan with many repeat customers: loyalty, reorders, order tracking and alerts for new drops.",
    lead: "Mobile apps for brands with many repeat customers: loyalty, reorders, order tracking and alerts for new drops. We start with what your customers already do most.",
    facts: [
      ["Timeline", "Scoped together, built in phases"],
      ["Platforms", "iPhone and Android"],
      ["First step", "A short call and a written scope"],
    ],
    handle: [
      {
        title: "Discovery",
        text: "We study your customers and orders and agree what the app should do first.",
      },
      {
        title: "App design",
        text: "Screens in your brand style, tested as a clickable prototype.",
      },
      {
        title: "Build for iPhone and Android",
        text: "One app for both phones, built and tested on real devices.",
      },
      {
        title: "Store connection",
        text: "Products, orders and customers synced with your Shopify store or website.",
      },
      {
        title: "Alerts and loyalty",
        text: "Notifications for new drops and restocks, and rewards for repeat orders.",
      },
      {
        title: "Launch and support",
        text: "We publish the app to the app stores and fix issues after launch.",
      },
    ],
    processTitle: "Built in phases, so you see it early.",
    process: [
      {
        when: "Week 1",
        title: "Discovery",
        text: "A call, your numbers and a written scope. We say plainly what the app should and should not do.",
      },
      {
        when: "Weeks 2–3",
        title: "Design",
        text: "Screens and a clickable prototype you can try on your own phone.",
      },
      {
        when: "Weeks 3–8",
        title: "Build in phases",
        text: "The core features first, shown to you at the end of each phase.",
      },
      {
        when: "After that",
        title: "Launch and support",
        text: "Published on the app stores, with fixes and updates after launch.",
      },
    ],
    forWhoTitle: "Who it's for",
    forWho: [
      {
        title: "Brands with repeat buyers",
        text: "Customers who come back every season or every month.",
      },
      {
        title: "Brands with loyalty ideas",
        text: "Points, early access or members-only drops for your best customers.",
      },
      {
        title: "Brands that sell steadily online",
        text: "If you are earlier than that, we will suggest a store or a site first.",
      },
    ],
    deliverablesTitle: "What an app can include",
    deliverables: [
      "iPhone app",
      "Android app",
      "Loyalty points",
      "Quick reorder",
      "Order tracking",
      "Push alerts",
      "Drop reminders",
      "Wishlist",
      "Store sync",
      "Admin panel",
    ],
    niche: [
      {
        title: "Drop alerts",
        text: "Tell your best customers the moment a new collection or a restock goes live.",
      },
      {
        title: "Skincare reorders",
        text: "Remind customers when a routine is about to run out, with one tap to reorder.",
      },
      {
        title: "Loyalty for lawn lovers",
        text: "Reward repeat orders with points your team can manage.",
      },
    ],
    reportTitle: "What you get",
    reportIntro: "A working app and everything your team needs to run it.",
    report: [
      "The app on the app stores",
      "Admin access",
      "Test results on real phones",
      "Installs and active users",
      "Source files",
      "Notes for support and updates",
    ],
    pairsWith: ["shopify-store-setup", "ai-automation", "social-media-management"],
    ctaTitle: "Thinking about an app for your brand?",
  },
};
