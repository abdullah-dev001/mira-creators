# W1 — Website landing page (build this first)

**Goal:** a live, fast, responsive landing page for Mira Creators that brings in leads by WhatsApp and email. **Only the landing page.** No login, no dashboard, no Supabase yet. After W1 the founder decides what comes next.

**Read:** `CLAUDE.md`, `docs/context/01-business.md`, `docs/context/03-brand.md`, `design/ui-guidelines.md` (§1–3, §5–6), `design/tokens/tokens.css`.
Look at: `design/screens/desktop/website-landing.png`, `design/screens/mobile/website-landing-mobile.png`. Structure + copy reference: `design/html/website-landing.html`.

## Setup (slim version of P00)
1. Vite + React + TypeScript (strict) + Tailwind v4 (`@tailwindcss/vite`), `react-router`, `lucide-react`, `clsx` + `tailwind-merge`, `@fontsource-variable/fraunces`, `@fontsource-variable/dm-sans`. ESLint + Prettier (+ tailwind plugin).
2. Folder structure as in `P00-setup.md` (create only what W1 uses: `src/app`, `src/components/ui`, `src/components/brand`, `src/features/website`, `src/styles`). Copy `design/tokens/tokens.css` to `src/styles/tokens.css`.
3. Do **not** install Supabase, TanStack Query or Zustand yet.
4. Copy logo SVGs to `src/assets/logo/`, favicon files + `apple-touch-icon.png` to `public/`, `og-image-1200x630.png` to `public/`.

## Components (only what the page needs)
`Logo` (stacked / horizontal / wordmark, tones), `Button` (primary, secondary, ghost; sm/md/lg; as link), `Container`, `SectionHeading` (eyebrow + serif title + lead), `Card`, `Chip`, `MobileMenu` (hamburger under 640px — design uses a `<details>` menu; a small accessible React menu is fine).

## Page sections (match the design)
1. **Header** — logo; links Services, Creators, How it works, Platform (anchors); "Join as a creator" (secondary) and **"Start a campaign"** (primary). Hamburger under 640px.
2. **Hero** — H1 "Creators that sell your next collection." + lead + two buttons + the dark campaign-preview card from the design (static mock of the dashboard: stage chips, creator codes, money lines).
3. **Category strip** — instead of brand logos (D-20): "Built for" Lawn · Pret · Formal · Skincare · Makeup · Fragrance. Replace with real logos later only with permission.
4. **Services** — 3 core cards (Influencer Marketing, Social Media Management, UGC Videos) + 4 secondary cards (AI Automation, Shopify Store Setup, Web Development, App Development). Each: icon, title, 1–2 lines, 3 bullet "what you get". **No prices.** Service detail pages do not exist yet: cards are not links (or link to `#contact`).
5. **How it works** — 01 Brief → 02 Shortlist (anonymized, you approve) → 03 Creators post (drafts approved first) → 04 Report (views, engagement, promo-code sales).
6. **Creators** — anonymized creator cards like the app (code `LH-07`, niche, city, follower range, engagement) + "Join as a creator" button (opens WhatsApp with a prefilled message, or a mailto for now).
7. **Platform** — "Your campaign dashboard": approvals, drafts, reports, invoices; small screenshot-style mock (reuse the hero card style). Message: free with every campaign.
8. **Why Mira** — the 5 points from `01-business.md` (transparent fees, vetted creators, dashboard, promo-code reports, lawn & skincare focus).
9. **CTA band (aubergine)** — "Planning your Eid or lawn launch?" + "Start a campaign" button + WhatsApp link.
10. **Footer** — logo, short line, links (anchors), email, WhatsApp, Instagram, © 2026 Mira Creators.

## Contact actions (no backend in W1)
- All "Start a campaign" buttons → `https://wa.me/<WHATSAPP_NUMBER>?text=<prefilled brief questions>` (brand name, product, launch date, budget range).
- "Join as a creator" → WhatsApp with a creator prefilled message (name, city, Instagram, followers, niche).
- Email link `mailto:<EMAIL>`.
- Put number, email and Instagram URL in `src/lib/constants.ts` — values are open questions (see `docs/plan/open-questions.md` #4, #12); use clear `TODO` placeholders until the founder provides them.
- A real brief form with Supabase comes later (P14).

## Quality bar
- Pixel-close to the design at 390px, 800px and 1440px; no horizontal scroll on mobile.
- Fraunces headings with tight tracking, DM Sans body; only token colours.
- SEO: `<title>Mira Creators — Creator marketing for lawn & skincare brands</title>`, meta description, Open Graph + Twitter card with `og-image-1200x630.png`, favicon set, `theme-color` `#FBF6F1`, `lang="en"`, `robots.txt`, `sitemap.xml`. Prerender `/` to static HTML at build time (pick the currently maintained Vite prerender option or a small Playwright script after `vite build`) so WhatsApp/Instagram link previews and Google see real content.
- Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95. Images in WebP/AVIF, lazy below the fold.
- Accessibility: one H1, logical headings, focus rings, 44px targets, alt text, `aria-label` on icon buttons.

## Deploy
Vercel or Cloudflare Pages (free): build `npm run build`, output `dist`. Custom domain later.

## Done when
- [ ] Page matches the design on mobile and desktop; all buttons open the right WhatsApp/email action.
- [ ] Lighthouse targets met; link preview shows the OG image.
- [ ] `docs/PROGRESS.md` updated (W1 ticked + short note), commit `feat: landing page`.

## Don't
Build service pages, login, dashboard, Supabase tables, PWA service worker or the full design system. Those come later.
