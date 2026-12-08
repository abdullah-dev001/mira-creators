# Decisions log

Every decision made while planning. Newest decisions go at the bottom. If a later chat changes something, add a new line rather than editing an old one.

| ID | Date | Decision |
|---|---|---|
| D-01 | Nov 2026 | Business: influencer-marketing-led agency, solo founder, Lahore, calls/messages only, unregistered for now, local Pakistan market first. |
| D-02 | Nov 2026 | Services: core = Influencer Marketing, SMM, UGC; secondary/upsell = AI Automation, Shopify, Web Dev, App Dev. |
| D-03 | Nov 2026 | Niche: lawn/pret/fashion + local skincare/makeup brands. |
| D-04 | Nov 2026 | Pricing model: hybrid, transparent. 20% management fee, min PKR 20,000; creators get full fee; creator and agency fees shown separately; later optional 10% managed-creator commission. |
| D-05 | Nov 2026 | Name "Mira Creators"; logo "Mira." with small "CREATORS"; palette Aubergine #3B1F3A, Cream #FBF6F1, Blush #F4D3DC, Charcoal #1E1A1D; Fraunces + DM Sans, tight tracking. |
| D-06 | Nov 2026 | Anti-bypass: brands see anonymized creator codes and follower ranges only; no brand↔creator messaging; message masking; watermarked samples; 12-month non-circumvention in both contracts. Brand self-request of creators / "pilot" with a creator is rejected. |
| D-07 | Nov 2026 | Product: PWA with roles admin, brand, creator. Reports, invoices and records visible in the app. Locked services as upsell cards with lead capture. |
| D-08 | Nov 2026 | Reports are entered/uploaded manually — no Instagram/Facebook/TikTok API dependency in v1. |
| D-09 | Dec 2026 | Stack: Vite + React + TypeScript + Tailwind v4 + React Router + TanStack Query v5 (server cache) + Zustand (small UI state) + react-hook-form/zod + Supabase. Redux Toolkit not used. |
| D-10 | Dec 2026 | No realtime. Freshness = query invalidation + refetch on window focus + polling only for an open message thread (15s) and badges/notifications (60s). |
| D-11 | Dec 2026 | Auth: email + password. Admin-created users get a temp password (shared on WhatsApp) and must change it on first login. Self-signup accounts wait for admin approval. Email confirmation and forgot-password come later with custom SMTP (Resend). |
| D-12 | Dec 2026 | Every DB change = a Supabase CLI migration in `supabase/migrations/`; RLS on every table; publishable key in the frontend, secret key only in Edge Functions. |
| D-13 | Dec 2026 | App UI: Slack-like layout, dark theme default, light theme optional; mobile bottom tabs; website in cream brand theme. |
| D-14 | 6 Dec 2026 | **Video storage: videos are uploaded to Google Drive with "Anyone with the link can view" and only the link is stored** (`external_url`). Supabase Storage holds images/PDFs ≤ 10 MB. Because Drive shows the owner's name, brands only ever receive links from **Mira's own Drive account** — admin copies creator videos into Mira's Drive before sending to a brand. |
| D-15 | Dec 2026 | Website shows no prices or packages anywhere. |
| D-16 | Dec 2026 | Positioning: transparent niche creator agency for lawn & skincare; do not compete with Walee/GroupM for big corporates; no self-serve marketplace. |
| D-17 | Dec 2026 | Pricing set: SMM Starter PKR 60k / Growth 90k per month; UGC PKR 15k per video, 5-pack 65k; launch offer (min fee only) for first 3 brands. |
| D-18 | Dec 2026 | Payment terms: ≥ 50% advance from brand before confirming creators; creators paid after brand payment. |
| D-19 | 6 Dec 2026 | **Build order: the public website landing page is built first, before anything else.** Everything after it is decided later. See `docs/plan/phases/W1-landing-page.md`. |
| D-20 | 6 Dec 2026 | Until real brands/creators give permission, the landing page shows no fake brand logos or creator names: brand strip becomes a category strip; creator showcase uses anonymized cards (code, niche, city, follower range) — same style as the app. |
| D-21 | 6 Dec 2026 | W1 landing page: all brand CTAs open WhatsApp with a prefilled brief (brand, product, launch date, budget range); creators get a prefilled WhatsApp join message. No "Log in" link and no Mira fee % shown on the site until the app exists. |
| D-22 | 6 Dec 2026 | Official Mira WhatsApp number is +92 318 4840738 (wa.me format `923184840738`), used for every website WhatsApp link. |
| D-23 | 6 Dec 2026 | Official Mira contact email is miracreatorsofficial@gmail.com (website footer, CTA band, mailto links). |
| D-24 | 8 Dec 2026 | Official domain is **miracreators.online** (live on Vercel). Used for canonical/OG URLs, robots.txt and sitemap. |
| D-25 | 8 Dec 2026 | One website for public pages and the logged-in app (later a PWA), no native app. No Docker or local Supabase: hosted DEV project for all work; PROD gets migrations once, at launch, pushed by the founder. |
| D-26 | 8 Dec 2026 | Money shows South Asian grouping (`PKR 1,20,000`). `formatPKR()` uses `en-IN`, because `en-PK` currently groups in thousands. |
| D-27 | 8 Dec 2026 | Database helpers live in a `private` schema (not exposed by the API). Nobody can change their own role/status; admins change other users'. The password-change flag is cleared by the database. Signup email enumeration is accepted until P16. |
| D-28 | 8 Dec 2026 | App shell: no duplicate controls on desktop (bell and user menu in the rail, theme toggle in the top bar). The mockup's "Preview as" is left out for now; an admin-only version comes later. |
| D-29 | 9 Dec 2026 | Website lead capture before P04: brand CTAs ("Start a campaign") go to `/brief`, "Join as a creator" to `/creators/apply`; WhatsApp stays as fallback. Forms post only to edge functions (Turnstile, honeypot, 10 KB cap, same email/WhatsApp within 10 min = silent duplicate). Brief asks for a visitor budget range (not our prices). Admin can change only status/follow-up/notes, never submitted text. |
| D-30 | 9 Dec 2026 | DEV holds real data (website leads + creator applications): no `db:reset`, no deleting data, only additive migrations. Fake demo data lives in `supabase/seed-fake.sql`, never loaded into DEV. |
| D-31 | 9 Dec 2026 | Creators read their whole `creator_private` row (schema.md), but may only change phone, email, payout method and payout account (trigger). Brands have no access to creators or `creator_private`. Brand `notes_internal` is not selectable from the client (admin reads it via RPC). Admin creates logins with the `admin-create-user` edge function: random 16-character temp password, shown once, never stored. |
| D-32 | 9 Dec 2026 | Admin judgement about a creator (admin notes, rating) lives in admin-only `creator_admin`; the creator never reads it. `rate_card` stays in `creator_private`: the creator reads it but cannot edit it (P09 may add "suggest new rates"). |
| D-33 | 9 Dec 2026 | Locked services: brands request a demo/quote only through `request_service_demo` (active brand member, own brand, message ≤ 1000 chars, one open lead per brand + service → "Already requested"). Lead → brand and application → creator are admin RPCs; accepting an application never creates a login. |
| D-34 | 9 Dec 2026 | A brand sees "Requested" on a locked service while it has an open lead for it. When admin sets that service to Active, the open leads for that brand + service are marked "won" automatically (database trigger). |
| D-35 | 9 Dec 2026 | Projects: fee budget, agency fee and internal notes are columns brands cannot select (admin reads them via `admin_project_internal`). Brands never query deliverables or file tables directly: `brand_deliverables()` returns only deliverables sent to them and only watermarked-preview/final files. Storage: private buckets, images/PDF ≤ 10 MB, path `{project}/{deliverable}/{version}-{uuid}.{ext}`, file type taken from the stored object, signed URLs 10 min. Video links must be https drive.google.com / docs.google.com. |
| D-36 | 9 Dec 2026 | Brand-facing UI never shows original file names: files are labelled "Preview v1" / "Final v1" (downloads `final-v1.jpg`), and `brand_deliverables()` does not return `file_name`. |
