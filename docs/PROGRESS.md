# Progress

Claude Code updates this after every phase: tick the box and write 3–6 lines (what now exists, anything skipped, anything the next phase must know).

**Current focus: W1 landing page.** Phases after it are decided later by the founder.

- [x] W1 Website landing page (includes slim setup)
- [ ] P00 Project setup (finish the rest of setup when the app work starts)
- [ ] P01 Design system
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
- **Founder TODO:** WhatsApp number, email, Instagram URL and domain are placeholders in `src/lib/constants.ts`, `index.html` (canonical/OG URLs), `public/robots.txt`, `public/sitemap.xml`.
- `react-router` is installed but not mounted (one page; keeps the bundle small). Mount it in `src/app/App.tsx` + `src/entry-server.tsx` when routes are added.
- Hamburger shows below 860px (not 640) so tablet widths still have navigation; "Join as a creator" header button shows from 1024px. No "Log in" link until the app exists.
- Skipped (no Supabase in W1): `db:reset`, `db:types`. Not deployed yet (Vercel/Cloudflare: build `npm run build`, output `dist`).

## How to create the first admin
Sign up normally, then run in the Supabase SQL editor:
`update public.profiles set role='admin', status='active' where id = (select id from auth.users where email='YOUR_EMAIL');`
