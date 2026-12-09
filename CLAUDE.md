# Mira Creators — notes for Claude Code

Agency PWA: admin, brand and creator roles. React + Vite + TypeScript + Tailwind v4 + TanStack Query + Zustand + Supabase.

## Current focus
App build, step by step (see docs/PROGRESS.md). One website (miracreators.online): public pages + a logged-in area for admin/brand/creator, later a PWA. No native app.

## Database
No Docker, no local Supabase. Two hosted projects: **DEV** (`mira-dev`, linked) for all work and testing, **PROD** (created later).
**Every migration goes to DEV only. PROD is pushed once, at launch, by the founder.**

## Business context
`docs/context/` holds every business decision (business model, pricing, brand, research, competitors, decisions log). Read the files a task needs — e.g. website copy → `01-business.md` + `03-brand.md`. If you make or are told a new decision, add a line to `docs/context/06-decisions-log.md`.

## How to work in this repo
- Each session: read this file, `docs/PROGRESS.md`, and **only** the phase file you were given in `docs/plan/phases/`. Open `docs/plan/schema.md` only for the sections the phase names. Open only the screenshots the phase names (`design/screens/...`).
- Do one phase per session. At the end: `npm run build`, `npm run lint`, `npm run db:push` (DEV), `npm run db:types`, update `docs/PROGRESS.md` (tick + 3–6 line note), commit. Never run `db:reset` as part of a phase: only when the founder asks.
- Do not read or rewrite files that the phase does not touch.

## Hard rules
1. Brand and creator must never be able to reach each other. No brand↔creator threads. Brands never receive creator names, handles, user ids, phone, email or links — only `brand_shortlist` RPC columns. Enforce in RLS/RPC, not just UI.
2. Every table has RLS enabled in the migration that creates it. Helpers are `security definer`, `stable`, `set search_path = ''`.
3. Never edit an applied migration; add a new one (`npm run db:new nnnn_name`).
4. Frontend uses only the **publishable** key. Secret key only in Edge Functions.
5. No realtime subscriptions. Freshness = TanStack Query invalidation + `refetchOnWindowFocus` + polling only for open message thread (15s) and badges/notifications (60s).
6. No hard-coded colours in components: use token classes from `src/styles/tokens.css` (`bg-surface`, `text-muted`, `bg-primary` …). Website uses brand classes (`bg-cream`, `text-aubergine`).
7. Fonts: Fraunces (headings, tracking -0.035em), DM Sans (everything else, tracking -0.01em).
8. Money in PKR with `formatPKR()` (South Asian grouping, D-26). Creator fees and agency fee are always shown separately.
9. Auth is email + password. Forgot password is a placeholder until P16.
10. Videos are never uploaded to Supabase: they are Google Drive public links stored in `external_url`; brands only get links from Mira's own Drive (decision D-14). Supabase Storage = images/PDFs ≤ 10 MB.
11. No prices or packages on the public website.
12. DEV now holds REAL data (website leads + creator applications from the live site). Never run db:reset or delete data on DEV. Only additive migrations.
13. Every list that can grow is paginated server-side (keyset/cursor, not offset), 25–50 per page, with filters and search done in the DB. No unbounded selects.

## Code conventions
- Feature folders: `src/features/<name>/{api.ts, schemas.ts, components/, pages/}`.
- `api.ts` holds a query-key factory (`brandKeys.list(filters)`, `brandKeys.detail(id)`), fetchers using the typed Supabase client, and `useX` hooks. Components never call `supabase` directly.
- Mutations invalidate the narrowest keys; use optimistic updates for approve/pass, mark-read, send message.
- zod schemas validate forms and RPC inputs. Types come from `src/lib/database.types.ts` (generated — never edit by hand).
- Every list: loading skeleton, empty state, error state. Every page works at 390px.
- Small components, named exports, no default exports except route modules.

## Commands
`npm run dev` · `npm run build` · `npm run lint` · `npm run test` · `npm run db:new <name>` · `npm run db:push` · `npm run db:types` · `npm run db:reset` (wipes the DEV database) · `npx supabase db query --remote -f supabase/tests/<file>.sql` (security tests)
All `db:*` commands except `db:new` act on the linked DEV project.
