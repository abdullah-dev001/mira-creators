# Mira Creators — Build plan (overview)

This is the master plan. Claude Code should **not** read this whole folder every session. Each session reads `CLAUDE.md`, `docs/PROGRESS.md` and **one** phase file from `docs/plan/phases/`. That keeps every session small and cheap.

## 1. What we are building

A PWA (installable on phone and laptop) for the Mira Creators agency, with three roles:

| Role | Who | Main jobs in the app |
|---|---|---|
| **admin** | You (and later team) | Brands, leads, creators, projects for all 7 services, approvals, uploads, reports, invoices, payouts, messages |
| **brand** | Client brand staff | Approve anonymized creators and drafts, see reports, invoices, content library, active + locked services, message Mira |
| **creator** | Influencers / UGC creators | Accept invites, read briefs, upload drafts, add post links, see payments, message Mira |

Plus a public website: landing page, 7 service pages, "send a brief" form, "join as creator" form.

**Hard rules (from the business model):**
1. A brand and a creator can **never** reach each other through the app. There is no brand↔creator thread, no creator handle, phone, email or link visible to a brand, and no creator sees brand staff contacts. This is enforced in the database (RLS), not only in the UI.
2. Brands see creators only as codes (e.g. `LH-07`) with follower **ranges**, until the campaign is contracted. The non-circumvention clause (12 months) covers the rest.
3. Services the brand has not bought show as **locked** cards with a teaser and a "Demo / Quote" button that creates a lead.
4. Reports are entered and uploaded **manually** by admin (no Instagram/TikTok API in v1).
5. **No realtime** in v1. Data refreshes on page focus, after every action, and by light polling in two places (open message thread, notification badge).
6. Auth: **email + password** only. Forgot password comes later (needs custom SMTP — see Phase 16).

## 2. Stack (final decisions)

| Area | Choice | Why |
|---|---|---|
| Build tool | **Vite** (latest stable) + **React** (latest stable) + **TypeScript** strict | Fast, simple SPA, ideal for a PWA |
| Styling | **Tailwind CSS v4** with `design/tokens/tokens.css` | Tokens already defined for dark/light |
| Routing | **React Router** (data mode: `createBrowserRouter`, lazy routes per role) | Code-splitting per role keeps the bundle small |
| Server state + caching | **TanStack Query v5** | Best fit for Supabase: caching, dedupe, background refetch, invalidation, optimistic updates. Replaces realtime via `refetchOnWindowFocus` |
| Client/UI state | **Zustand** (tiny: theme, sidebar, drawer) | Redux Toolkit would add boilerplate for very little client state. RTK Query is a good tool but TanStack Query is the more common pairing with Supabase and needs no store setup |
| Forms + validation | **react-hook-form + zod** | Same zod schemas reused for API input checks |
| Backend | **Supabase**: Postgres + RLS, Auth, Storage, Edge Functions (only where a secret key is needed) | |
| Supabase keys | **Publishable key** (`sb_publishable_…`) in the app; **secret key** (`sb_secret_…`) only inside Edge Functions | Legacy `anon` / `service_role` keys are being deprecated by end of 2026 |
| DB changes | **Supabase CLI migrations** in `supabase/migrations/`, one file per change, never edit an applied migration | |
| Types | `supabase gen types typescript` → `src/lib/database.types.ts` after every migration | |
| PDFs | `@react-pdf/renderer` in the browser; the PDF is uploaded to Storage on "Publish" so the same file is kept | No server needed |
| PWA | `vite-plugin-pwa` (Workbox) | Manifest, icons, service worker, update prompt |
| Icons | `lucide-react` | Matches the line icons in the design |
| Dates / money | `date-fns`, `Intl.NumberFormat('en-PK', …)` | |
| Tests | Vitest (utils), **pgTAP via `supabase test db`** for RLS, Playwright smoke test at the end | RLS tests prove the anti-bypass rules |
| Hosting | Vercel or Cloudflare Pages (free tier), SPA rewrite to `index.html` | |
| Email (later) | Resend (or Brevo) as custom SMTP for Supabase Auth + notification emails | |

## 3. Phases (do them in this order)

Each phase ends with: app builds, lint passes, migrations apply on a fresh DB, `PROGRESS.md` updated, one git commit.

| # | Phase | Main output | Migrations |
|---|---|---|---|
| P00 | Project setup | Repo, Vite+TS+Tailwind, folders, env, Supabase CLI init, CLAUDE.md in place | — |
| P01 | Design system | Tokens, fonts, Logo, all base UI components, theme toggle, `/dev/ui` page | — |
| P02 | Database base + auth | Enums, helper functions, profiles, signup/login/logout, pending screen, route guards | 0001–0002 |
| P03 | App shell | Rail + sidebar + top bar (desktop), drawer (tablet), bottom tabs (mobile), role nav, placeholder pages | — |
| P04 | Brands, creators, admin users | Admin CRUD for brands, brand members, creators (+ private data), approve pending accounts, create user with temp password | 0003–0004 |
| P05 | Services + locked cards + leads | Service catalog, brand services, teasers, leads inbox | 0005 |
| P06 | Projects core (all 7 services) | Projects with type-specific stages, deliverables + files, storage buckets, admin project pages | 0006–0007 |
| P07 | Influencer campaign flow | Shortlist → brand approval → invite → contract → drafts → live, anonymized creator cards | 0008 |
| P08 | Brand portal | Brand home, approvals, campaigns, content library, services page | — |
| P09 | Creator portal | Home, invites, tasks, draft upload, post links, media kit, profile | — |
| P10 | Messages | Admin↔brand and admin↔creator threads, masking trigger, unread counts, polling | 0009 |
| P11 | Reports | Manual metrics entry + CSV import, screenshots, brand report view, PDF | 0010 |
| P12 | Money | Invoices (creator fee + agency fee shown separately), payments, creator payouts, PDFs | 0011 |
| P13 | Notifications + activity | In-app notifications from DB triggers, bell + list, activity timeline | 0012 |
| P14 | Public website | Landing, 7 service pages, brief form + creator apply form → leads, SEO/prerender | 0013 |
| P15 | PWA | Manifest, icons, service worker, update prompt, iOS install guide, offline page | — |
| P16 | Hardening + launch | RLS test suite, advisors, performance, custom SMTP, (optional) email confirm + forgot password, deploy, backups | 0014+ |

> **Decision D-19 (6 Dec 2026): build `phases/W1-landing-page.md` first, before every other phase.** After W1 the founder decides the next step; the table above is the order for the app work that follows.
>
> If you need the website live early to win the first clients, do **P14 right after P01** (it only needs the design system and the `leads` table — create migration 0005 first). Everything else stays in order.

## 4. How to run each session with Claude Code (token saving)

1. Start a fresh session (`/clear`).
2. Prompt:
   > Read `CLAUDE.md`, `docs/PROGRESS.md` and `docs/plan/phases/P0X-name.md`. Do only this phase. Use `docs/plan/schema.md` only for the tables this phase lists. Open only the screenshots this phase lists.
3. For big phases ask for a short plan first (plan mode), approve, then build.
4. When done, Claude Code: runs `npm run build` and `npm run lint`, applies migrations to a fresh local DB (`supabase db reset`), regenerates types, ticks the phase in `docs/PROGRESS.md` with a 3–6 line note (what exists, anything left), and commits.
5. Never ask Claude Code to "read the whole project". `PROGRESS.md` is the memory between sessions.

## 5. Environments

- **Local (recommended):** Docker + `supabase start` → local Postgres, Auth, Storage, Studio. `supabase db reset` re-runs all migrations + `seed.sql`.
- **Remote:** one Supabase project for production (free plan while testing, Pro $25/month at launch so it never pauses). Push migrations with `supabase link` + `supabase db push`.
- If Docker is not possible on your machine: use a second free Supabase project as "dev" and push migrations to it instead of running locally.

`.env.local` (never commit):
```
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```
Edge function secrets (`SUPABASE_SECRET_KEY`, `RESEND_API_KEY`, `TURNSTILE_SECRET`) are set with `supabase secrets set`, never in the frontend.

## 6. Files in this plan

- `../context/` — business context and decisions log (read what a task needs).
- `phases/W1-landing-page.md` — **the first thing to build**.

- `schema.md` — every table, column, enum, RLS rule and storage bucket, grouped by migration.
- `phases/P00…P16` — one file per phase.
- `open-questions.md` — decisions still to make (answer them when the phase arrives).
- `../PROGRESS.md` — checklist Claude Code updates after each phase.
