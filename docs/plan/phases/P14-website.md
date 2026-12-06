# P14 — Public website

**Goal:** the marketing site from the design, with real lead capture. Can be built right after P01 if you need it early (then create migration 0005 first).

**Read:** `schema.md` **0013_website** (+ `leads` from 0005). Screenshots: `desktop/website-landing.png`, `desktop/website-service-influencer.png`, `mobile/website-landing-mobile.png`, `mobile/website-service-mobile.png`. HTML: `design/html/website-landing.html`, `design/html/website-service-influencer.html` (structure and copy reference).

## Build
1. `features/website/` with a `SiteLayout` (cream header with hamburger under 640px, footer). Pages:
   - `/` landing — all sections from the design: hero with campaign preview card, brands strip, 3 core + 4 secondary services, how it works, creators showcase, platform, why us, CTA, footer.
   - `/services/:slug` — one template, content from `features/website/services-content.ts` for all 7 services: influencer-marketing, social-media-management, ugc-videos, ai-automation, shopify-store-setup, web-development, app-development. Sections: hero, what we handle, process (timeline), who/what it's for (table or cards), deliverable types (chips), "built for lawn and skincare", what the report shows, pairs well with, CTA. **No prices or packages anywhere.** Write the copy for the 6 missing services in the same voice as the influencer page (short, concrete, English).
   - `/brief` — brief form (name, brand, email, WhatsApp number, service, budget range, launch date, message) → edge function `submit-lead`.
   - `/creators/apply` — creator application (name, city, handles, followers, niches, WhatsApp, email) → edge function `submit-creator-application`.
   - `/privacy`, `/terms` — simple pages (text to be provided).
2. Brands strip and creators showcase read from a small static config (`showcase.ts`) — replace placeholders when real names/logos are ready (only with permission).
3. Migration `0013_website` + two edge functions: verify Cloudflare Turnstile token, honeypot, basic length checks, insert with the secret key, return ok. Add a WhatsApp click-to-chat button (`https://wa.me/92XXXXXXXXXX`).
4. SEO: per-page `<title>`, meta description, Open Graph (`brand/logo/social/og-image-1200x630.png`), `sitemap.xml`, `robots.txt`. Prerender `/` and `/services/*` to static HTML at build time (pick the currently maintained Vite prerender option, or a small Playwright script that runs after `vite build`) so search engines and WhatsApp/Instagram link previews get real HTML.
5. Website must not load the app bundles (separate lazy route tree).

## Done when
- [ ] Pages match the design at 390 / 800 / 1440px.
- [ ] Brief form creates a lead in admin Leads; creator form creates an application (admin list: add a simple page under Creators → Applications with Accept → creates creator row).
- [ ] Lighthouse mobile: Performance ≥ 90, SEO ≥ 95 on the landing page.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
