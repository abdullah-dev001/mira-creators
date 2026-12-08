# Progress

Claude Code updates this after every phase: tick the box and write 3–6 lines (what now exists, anything skipped, anything the next phase must know).

**Current focus: app build, step by step.** P00–P01 are done; the founder picks the next phase.

- [x] W1 Website landing page (includes slim setup)
- [x] P00 Project setup
- [x] P01 Design system
- [ ] P02 Database base + auth
- [ ] P03 App shell
- [ ] P04 Brands, creators, user management
- [ ] P05 Services, locked cards, leads
- [ ] P06 Projects core
- [ ] P07 Influencer campaign flow
- [ ] P08 Brand portal
- [ ] P09 Creator portal
- [ ] P10 Messages
- [ ] P11 Reports
- [ ] P12 Money
- [ ] P13 Notifications + activity
- [ ] P14 Public website
- [ ] P15 PWA
- [ ] P16 Hardening + launch

## Notes
(Phase notes go here, newest at the bottom.)

**W1 — landing page (6 Dec 2026).** Vite 8 + React 19 + TS strict + Tailwind v4 landing page at `/` (`src/features/website`), with `Logo`, `Button`/`ButtonLink`, `Container`, `SectionHeading`, `Card`, `Chip`, `MobileMenu`. `npm run build` prerenders `/` into `dist/index.html` (Vite SSR build + `scripts/prerender.mjs`, then hydrates). Lighthouse mobile (local): Perf 92–100, A11y 100, Best practices 100, SEO 100.
- Live on miracreators.online via Vercel; domain, WhatsApp, email and Instagram are set.
- Routes live in `src/app/routes.ts` (there is no `App.tsx`); react-router is mounted in `src/main.tsx`.
- Hamburger shows below 860px (not 640) so tablet widths still have navigation; "Join as a creator" header button shows from 1024px. No "Log in" link until the app exists.

**P00 — setup (8 Dec 2026).** Query, Zustand, Supabase, form, zod, date-fns, Vitest and Supabase CLI added; DEV project linked, types generated (empty schema).
- `/login` and `/app` are lazy "Coming soon" pages inside `src/app/AppRoot.tsx` (providers + noindex). Non-prerendered paths are served `dist/app.html` (empty noindex shell) by `vercel.json`.
- `src/lib/supabase.ts` is not imported yet. Before it is, add the two `VITE_` vars in Vercel.

**P01 — design system (8 Dec 2026).** Components in `src/components/ui` (website `Button`/`Card`/`Chip` extended: app variants `solid|outline|quiet|danger`, `Card variant="surface"`, `Badge`); Radix only for `Dialog` and `Dropdown`. Gallery at `/dev/ui` (dev server only).
- Theme applies only to the logged-in area (`useAppTheme`, `scripts/theme-init.js` prevents flash); `index.html` stays light for the website.
- Light `--fill` and `--chip-fg` changed to match the screenshots; money uses `en-IN` grouping (D-26). Not checked in a browser. Rail and sidebar are left for P03.

## How to create the first admin
Sign up normally, then run in the Supabase SQL editor:
`update public.profiles set role='admin', status='active' where id = (select id from auth.users where email='YOUR_EMAIL');`
