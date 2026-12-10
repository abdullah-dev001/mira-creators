# Progress

Claude Code updates this after every phase: tick the box and write 3–6 lines (what now exists, anything skipped, anything the next phase must know).

**Current focus: app build, step by step.** P00–P13, P15 and Step 5 (website lead capture, part of P14) are done; the founder picks the next phase.

- [x] W1 Website landing page (includes slim setup)
- [x] P00 Project setup
- [x] P01 Design system
- [x] P02 Database base + auth
- [x] P03 App shell
- [x] P04 Brands, creators, user management
- [x] P05 Services, locked cards, leads
- [x] P06 Projects core
- [x] P07 Influencer campaign flow
- [x] P08 Brand portal
- [x] P09 Creator portal
- [x] P10 Messages
- [x] P11 Reports
- [x] P12 Money
- [x] P13 Notifications + activity
- [ ] P14 Public website (/brief, /creators/apply + edge functions done in Step 5)
- [x] P15 PWA
- [ ] P16 Hardening + launch: code part done (Step 13a); the founder runs docs/LAUNCH.md
  - [x] Cross-role security suite (pgTAP) · [x] CI (fresh DB from zero + tests) · [x] Indexes, lint, advisors
  - [x] CSP + HSTS · [x] Forgot / reset password (flag OFF) · [x] Bundle report + font subsets · [x] docs/LAUNCH.md
  - [ ] Launch steps (founder) · [ ] Launch checklist §5 (legal PDFs, device tests, tag v1.0.0)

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

**P02 — database base + auth (8 Dec 2026).** `app_settings`, `profiles`, triggers and RLS on DEV; helpers are in `private` (see schema.md). Auth pages, guards (`src/app/guards.tsx`) and empty role homes; no browser testing yet.
- Tests: `npx supabase db query --remote -f supabase/tests/0002_profiles_auth.test.sql` (`test db` needs Docker). Lint and advisors clean. Seed: `npm run db:push -- --include-seed`.
- DEV dashboard still needs "Confirm email" off and minimum password length 8. P04: set `must_change_password` after writing the temp password.

**P03 — app shell (8 Dec 2026).** Shell in `src/components/layout`, menus in `src/app/nav.ts` (add a page there, in `routes.ts` and in `features/<role>/pages.tsx`; a test checks they match). Not checked in a browser.
- Stubs in `useShellData.ts`: channels (P06), brand name (P04), badges (P10/P13). Bell, search, admin message list are placeholders; brand has no bell on phones (P13).
- Desktop: bell + user menu only in the rail (D-28). `viewport-fit=cover` is added to `app.html` only. Website markup unchanged; its preload list changed (+2 kB).

**Step 5 — website lead capture (9 Dec 2026).** Migration `0005_website_leads` (`leads`, `creator_applications`; admin select + update of status/follow-up/notes only, no client inserts); `brand_id`/`assigned_to`/`creator_id` are uuids without FK until P04. Edge functions `submit-lead`, `submit-creator-application` on DEV (`verify_jwt` off; origin allowlist, 10 KB cap, honeypot, zod, Turnstile, 10-min duplicate check). Form rules shared by site and functions: `supabase/functions/_shared/forms.ts`.
- `/brief` and `/creators/apply` prerendered + in sitemap; all "Start a campaign" / "Join as a creator" buttons point there. Turnstile loads only on those pages. Landing markup unchanged except link targets; ~1 kB more JS split into 2 small preloaded chunks.
- Admin: Brands & leads → Leads tab, Creators → Applications tab (drawer, status, follow-up, notes). `Dialog variant="drawer"` added. Tests: `supabase/tests/0005_website_leads.test.sql`.
- **Moved to Step 6:** `services` rows, `brand_services`, `service_teasers`, `request_service_demo`, locked cards, "Convert to brand", "Accept → creator row", and the FKs above.
- Vercel needs `VITE_TURNSTILE_SITE_KEY` (+ the two Supabase vars) before deploy. Redeploy functions with `npx supabase functions deploy submit-lead submit-creator-application --use-api`. Not checked in a browser.

**P04 — brands, creators, users (9 Dec 2026).** Migrations `0003_brands`, `0004_creators`, `0004b_p04_links` (lead/application FKs, `admin_pending_accounts`, `admin_approve_account`). Edge function `admin-create-user` (verify_jwt + active admin checked in `profiles`; 16-character temp password returned once). Admin UI: Brands tab (list + drawer: profile, logo, members, notes), Creators tab (filters + drawer with "Visible to brands" / "Private — admin only"), Settings → Pending accounts. Brand name in the shell now comes from the DB.
- Tests: `supabase/tests/0004_brands_creators.test.sql` (+ 0002, 0005 still pass), `src/features/accounts/create-user.test.ts`. Lint + advisors clean except "leaked password protection" (dashboard setting). Not checked in a browser.
- `brand_public` view deferred to 0008 (a definer view would let every user list brands). Brands list has no "active services" column until Step 6. `rate_card` has no form yet (P12).
- Creators can read their own `admin_notes` and `rating` (whole private row, per schema.md); move them to an admin-only table if that is unwanted.
- Fake data: `supabase/seed-fake.sql` (never on DEV). Redeploy with `npx supabase functions deploy admin-create-user --use-api`.

**P05 — services, locked cards, lead conversion (9 Dec 2026).** Migrations `0005b_creator_admin` (notes + rating moved out of `creator_private`, values copied), `0005c_services` (`services` 7 rows, `brand_services`, `service_teasers`, `request_service_demo`, `admin_convert_lead_to_brand`, `admin_accept_application`), `0005d` (lint fix). Brand: Services page + "Your services" panel on Home (active rows, locked cards, request sheet). Admin: brand drawer → Services tab (status + teaser), Leads filters (source/service) + "Convert to brand", Applications "Accept as creator", Brands list "Active services" column; creator drawer has a "Mira only" card.
- Tests: `supabase/tests/0005c_services_creator_admin.test.sql` (+ 0002, 0004, 0005 pass). Lint + advisors clean except leaked password protection (dashboard). Not checked in a browser.
- Locked = no `active` row (paused/ended services show as locked cards). A brand user in more than one brand cannot request demos (RPC refuses). Active services have no project link yet (P06).
- Hiding a teaser shows the default copy for that service; it does not hide the card.

**P06 — projects core (9 Dec 2026).** Migrations `0006_projects` (projects, stage history trigger, `project_stages()`, `valid_stage`, `can_see_project`, `admin_project_internal`), `0007_deliverables_storage` (deliverables, deliverable_files, private `deliverables` + `creator-samples` buckets, `brand_deliverables`, `brand_review_deliverable`). Admin: Campaigns / Social media / UGC orders / Tech projects lists, 4-step wizard (briefs in `features/projects/briefs.ts`), project page (clickable StageBar + confirm, Overview with "Mira only" fees/notes, Deliverables list/calendar + drawer, Files). Brand: Campaigns list + detail (approve / request changes, optimistic), Content library. Sidebar channels are live.
- Fees + internal notes are not granted to clients (admin RPC). Deliverables/files tables are admin-only; brands read only via `brand_deliverables()` (sent/approved/published, preview/final files only, no internal feedback or creator ids). Storage reads checked per object; file type/size taken from the stored object; Drive-only https links (D-35).
- Tests: `supabase/tests/0006_projects_deliverables.test.sql` (+ 0002/0004/0005/0005c pass), `src/features/projects/files.test.ts`. Lint clean; advisors: only leaked password protection (dashboard) + info "unused index". Not checked in a browser.
- Brand UI never shows original file names ("Preview v1" / "Final v1", downloads named `final-v1.jpg`); `0007b` drops `file_name` from `brand_deliverables()`.
- Signed URLs last 10 min (cached 8). Creator access to deliverables + `creator-samples` brand read come with 0008. Activity/Money tabs are placeholders (P12/P13).

**P07 — influencer campaign flow (9 Dec 2026).** Migrations `0008_campaign_creators` (+ `0008b` lint casts): `campaign_creators`, `campaign_creator_events` (dispute log), `campaign_creator_samples`, `cc_transition_allowed` + guard trigger, RPCs `brand_shortlist`, `brand_shortlist_projects`, `brand_decide_creator` (approve/pass/undo), `creator_respond_invite`, `my_campaigns`, `brand_public`, `admin_share_shortlist`, `admin_invite_approved`, `admin_mark_contracted` (creates deliverables from "1 reel + 3 stories"), `admin_set_cc_status`. UI in `src/features/campaigns`: admin Creators tab + Money card (influencer/UGC projects), brand Approvals (grid / phone swipe stack, badge), creator Invites (badge).
- Anti-bypass (D-37/D-38): no brand policy on `creators`; engagement shown as a band; sample paths `{cc_id}/{uuid}.webp`, re-encoded (no EXIF) + "Mira." burned in. Creators get RPCs only, not `projects`/`deliverables` (those carry brand staff ids) — creator deliverable access comes as an RPC in P09. `brand_public`/`my_campaigns` are RPCs, not security-definer views.
- Tests: `supabase/tests/0008_campaign_creators.test.sql` (+ 0002/0004/0005/0005c/0006 pass), `src/features/campaigns/format.test.ts`. db lint clean; advisors: only leaked password protection (dashboard) + info "unused index". Not checked in a browser.
- `calc_agency_fee` is a client helper (`calcAgencyFee`) from the project's pct/min; P12 may move it to SQL. Signing date is checked against the server's UTC date. No seed data added (DEV has real data).

**Temp password dialog + admin reset (9 Dec 2026).** The one-time password now lives in `useTempPassword` and is shown by `TempPasswordDialog` (mounted in `ThemedLayout`). New edge function `admin-reset-password` (brand/creator logins only); both admin functions share `_shared/admin-handler.ts`. Check: `sh supabase/tests/admin-functions.sh`. Redeploy: `npx supabase functions deploy admin-create-user admin-reset-password --use-api`.

**P08 + P09 — brand + creator portals (9 Dec 2026).** Migrations `0009_portals` (`deliverables.creator_feedback`, creator RPCs `my_tasks` / `creator_submit_draft` / `creator_add_post_link`, creator storage policies, `brand_deliverables` hides post links until published, `brand_team`, `media_kits` + `rotate_media_kit_token` + anon `public_media_kit`), `0009b` (`my_tasks.upload_folder`), `0009c` (kit text may not contain a creator code). Brand: Home (needs-action, active projects, report/invoice cards empty until P11/P12), Approvals tabs Creators / Drafts / Approved, campaign detail creators by code, library filters, Team (read-only), Profile. Creator: Home (install hint, current task, invites, payments, media kit), Tasks + task detail (Drive-link or ≤10 MB upload with progress, versions, Mira feedback, post links), Media kit (brand view, editable niches/styles/city, Private card, share link), Payments (summary; payouts P12), Profile. Admin deliverable drawer: "Feedback for the creator".
- Tests: `supabase/tests/0009_portals.test.sql` (+ all older SQL tests pass), `src/features/tasks/tasks.test.ts`. db lint clean; advisors: only leaked password protection (dashboard). Not checked in a browser.
- Creators cannot edit their handles (P04 trigger kept); "Paid this month" shows "—" until payouts exist (P12). Admin Profile page is still a placeholder. Drafts are not in the Approvals badge (shortlist only).
- `cc_transition_allowed` now also lets a creator go `contracted → draft_submitted` and `draft_approved → posted` (when every deliverable is live).

**P10 — messages (9 Dec 2026).** Migrations `0010_messages` (threads with the brand↔creator check constraint, messages, `message_originals`, `thread_reads`, `prepare_message` trigger: party check, 4,000 cap, 20/min rate limit, attachments from stored objects, masking via `private.mask_contact_text`; RPCs `list_threads`, `thread_messages`, `mark_thread_read`, `my_unread_counts`, `my_default_thread`, `admin_open_thread`; private bucket `message-files`), `0010b` (wall-clock timestamps for messages/reads). UI in `src/features/messages`: admin Inbox (search, Brands/Creators/Unread filters, masked tag → original), brand/creator Messages ("Mira team" opens straight away; list appears once project threads exist), routes `inbox/:threadId` / `messages/:threadId` (phones: full-screen thread, sticky composer, safe areas), "Message" buttons in brand drawer, creator drawer (with login) and project page. Shell badges use `my_unread_counts()`.
- Tests: `supabase/tests/0010_messages.test.sql` (+ all older SQL tests pass), `src/features/messages/messages.test.ts`. db lint clean; advisors: only leaked password protection (dashboard). Not checked in a browser.
- Rate-limit/length/file errors show a friendly line in the composer and the text + files come back. A one-time notice tells a brand/creator their contact details were hidden (localStorage per user).
- Masking cannot catch everything (e.g. "insta noor dot lawn", numbers spelled out); admin sees originals. Thread pages load the latest 200 messages (no "load older" yet). P13 adds message notifications.

**Pagination (9 Dec 2026).** Migration `0011_pagination`: keyset RPCs `list_threads_page`, `thread_messages_page`, `my_campaigns_page`, `my_current_campaign`, `my_campaign_totals`, `my_tasks_page`, `brand_shortlist_page`, `brand_deliverables_page`, `brand_review_counts`, `admin_pending_accounts_page` (each `(p_cursor jsonb, p_limit)`, limit clamped 1..100, same access checks as the RPC it pages; old RPCs kept for the deployed app). Table lists (leads, applications, brands, creators, projects, deliverables) page with PostgREST keyset filters (RLS untouched); indexes for every sort + filter, `deliverables.list_at` generated sort column, pg_trgm on brand name/city.
- Client: `src/lib/pagination.ts` (`keysetFilter`, `toPage`, `patchPages`), `LoadMore` (button; auto on phones), `useInfiniteQuery` everywhere, 30 per page. Messages: latest 30, "Load older" + auto at top with scroll kept, poll fetches only newer rows (30 s overlap, de-duplicated). Inbox filter/search in the DB. Badges/totals from count RPCs.
- `0011b`: `next_creator_code` truncated "100" to "10" (lpad) — fixed; the 100th creator of a city would have failed.
- Tests: `supabase/tests/0011_pagination.test.sql` (limit caps, keyset, brand/creator isolation), `src/lib/pagination.test.ts`; 0010 test scoped to its own threads (DEV has real ones). All SQL tests pass; db lint clean; advisors: only leaked password protection. Not checked in a browser.
- Still unpaginated (bounded/aggregate): brand team, admin campaign creators tab (per project), `brand_shortlist_projects`, `my_unread_counts`; pickers (brands, unlinked creators) show the first 100.

**Searchable pickers (9 Dec 2026).** Migration `0012_pickers`: admin-only `admin_creator_picker(search, status, unlinked, cursor, limit)` (code, city, legal name, handle; keyset on code; limit 1..100) + trigram indexes. `AsyncPicker` (combobox, debounced DB search, 20 a page, "More results") with `BrandPicker` / `CreatorPicker`; used in New project, Projects brand filter, Approve account (brand + unlinked creator). `useBrandOptions`/`useUnlinkedCreators` removed. Creators list + Add creators dialog search code/city in the DB.
- Library, approvals, invites, tasks and pending accounts were already keyset-paginated (0011). Still bounded/unpaginated: brand team, per-project campaign creators, `brand_shortlist_projects` (brand's own campaign select). Tests: `supabase/tests/0012_pickers.test.sql`.

**P11 — reports (9 Dec 2026).** Migration `0013_reports`: `reports` (billed_creator_fees / billed_mira_fee "as invoiced", PDF path, publish stamps), `report_metrics` (schema.md `spend` → Mira-only `internal_cost`; ≤300 rows), `report_files` (≤30), admin view `report_metrics_calc` (billed vs internal CPV/ROAS), private bucket `reports` (JPEG/PDF ≤10 MB), brand RPCs `brand_reports_page` / `brand_report` / `brand_report_metrics` / `brand_report_files` / `brand_report_pdf`. Brand cost metrics use only billed amounts (D-43); labels are creator codes, post link once published; published reports are frozen (unpublish to edit) and the database refuses publishing without the stored PDF.
- Admin: project → Reports tab (`?tab=reports&report=id`): header + billed amounts ("Fill from project"), rows (dialog), CSV import (2 MB, column whitelist, zod, preview with row errors) / template / export (formula-safe), screenshots (re-encoded JPEG, no EXIF), Preview = brand RPC data, Publish → `@react-pdf/renderer` PDF (lazy chunk, static Fraunces/DM Sans woff) → bucket. Menu Reports lists all. Brand: Reports list, `/reports/:id` (KPIs, bars, per-creator table, screenshots, PDF via 60 s signed link), Home "Latest report".
- Tests: `supabase/tests/0013_reports.test.sql` (isolation, drafts hidden, no non-admin writes, anon nothing, no internal fields + billed-only costs), `src/features/reports/reports.test.ts`. db lint clean; advisors: only leaked password protection. Not checked in a browser.
- Numbers use en-IN grouping like `formatPKR` (D-26: ICU en-PK groups by thousands). No DB reset (DEV has real data). Report notifications: P13. The render chunk is ~470 kB gzip, loaded only on Publish.

**P12 — money (9 Dec 2026).** Migration `0014_money`: `invoices`, `invoice_items` (creator fee / Mira fee / service / expense / other lines), `payments`, `payouts`, `money_events` (audit log), gap-free `MIRA-YYYY-NNNN` numbers, buckets `invoices` + `payment-proofs` (private, JPEG/PDF ≤10 MB, no delete). Totals and the Mira fee (20 %, min 20,000, override + reason) are computed in the DB; issued invoices are locked, changed only by void + new draft; payments/payouts are voided/cancelled with a reason, never deleted (D-45).
- Admin: Money (Invoices: keyset list, status/overdue/brand filters, editor drawer with lines per creator or one total, discount, issue → stored PDF, record/void payments with proof, void + new draft; Payouts: owed / paid this month, "Mark paid" shows the creator's bank/JazzCash details and the D-18 warning), project → Money tab (invoices, payouts, margin), Settings → Billing. Brand: Invoices list + `/invoices/:id` (PDF via signed link), Home invoices card. Creator: Payments shows payout history (Paid + date + method + proof) and "Paid this month".
- Tests: `supabase/tests/0014_money.test.sql` (brand A/B, creator A/B, anon, locked invoices, no non-admin payments, void-only history, fee rules), `src/features/money/money.test.ts`. db lint clean; advisors: only leaked password protection. Not checked in a browser.

**P13 — notifications + activity (9 Dec 2026).** Migration `0015_notifications_activity`: `notifications` (own rows only; client may update `read_at` only, no insert/delete) and `activity_log` (admin table; brands via `project_activity_page()` allow-list, whitelisted meta, no actor ids). One trigger function per event: shortlist shared (statement-level, "N creators need your approval"), brand decision, invite, invite answer, draft submitted, sent to brand, content approved/changes, report published, invoice issued, payout paid, new message (merged while unread), new lead, new application, stage changes. RPCs `my_badges()` (all nav counts + unread, key `['badges']`), `admin_today()`.
- UI `src/features/notifications`: bell with unread count (60 s poll while visible) opening a drawer/bottom sheet (keyset list, mark read on click, "Mark all read"), admin Home = "Today" (unread + overdue deliverables/invoices, follow-ups, payouts due), project Activity tab (admin) and Activity section on the brand campaign page.
- Tests: `supabase/tests/0015_notifications_activity.test.sql` (+ all older SQL tests pass), `src/features/notifications/notifications.test.ts`. db lint clean; advisors: only leaked password protection. Not checked in a browser. No reset (DEV has real data).
- The bell is a drawer on every size (not a separate mobile page). Web push / email copies are still "later".

**P15 — PWA (9 Dec 2026).** `vite-plugin-pwa` (generateSW, `registerType: 'prompt'`); own `public/manifest.webmanifest` (start_url `/app`, scope `/`, icons in `public/icons/`) linked only from `app.html` with the Apple tags (added in `scripts/prerender.mjs`), plus `public/offline.html`.
- SW registered only from AppRoot on app paths (`src/features/pwa/paths.ts`, same regex as `APP_NAV` in `vite.config.ts`); website bundle has no SW code. Precache: JS/CSS/fonts/icons + `app.html`/`offline.html` (no website HTML; chunks > 1.5 MB such as PDF rendering stay network). App navigations → cached `app.html`; other navigations network-only with offline fallback; `*.supabase.co`, storage/auth/rest paths and `?token=` URLs network-only.
- "New version available → Refresh" banner (hourly update check), "Install app" in the avatar menu + brand/creator home (Chrome/Edge), iOS Share → Add to Home Screen card (14-day snooze). Logout clears the query cache and non-precache caches. `vercel.json`: `sw.js` no-cache.
- Not done: IndexedDB query persistence (optional), Lighthouse/installability and device checks (not run, as asked).

**P16 code — hardening + launch guide (9 Dec 2026).** `supabase/tests/0016_cross_role.test.sql`: one pgTAP suite with 151 checks (admin, brand A/B, creator X on A's campaign, creator Y, anon). It covers RLS on every table, definer search_path, RPC columns, list limits 1..100, reports, money, messages and masking, notifications, the media kit token and every storage bucket. Passes on DEV (`db query --remote --yes -f`, always rolled back). `.github/workflows/ci.yml` builds, lints and tests the app, then `supabase start` (every migration from zero), `db lint`, `supabase test db` and the older plain-SQL tests through psql. **It has not run yet:** if the from-zero step fails after the first push, fix it with a new migration.
- `0016_indexes`: every FK already had an index; the new partial indexes cover the open-due and follow-up filters in admin Today. db lint is clean; advisors show only leaked password protection (Pro), unused-index notes and the private counter table.
- `vercel.json`: CSP + HSTS + COOP; the theme script is now `/theme-init.js` (precached), so there are no inline scripts. Not checked in a browser, as asked: step L of LAUNCH.md covers that.
- `VITE_EMAIL_AUTH_ENABLED` (src/lib/config.ts): OFF keeps the WhatsApp reset page. ON: `/forgot-password` sends the email with the same message for every address, and `/reset-password` shows the form only from a recovery link. Signup confirm links land on /login.
- Fonts: own `@font-face` (latin + latin-ext only). The build ends with `scripts/bundle-report.mjs`: per-role gzip sizes, and it fails if a website page loads app code.
- `docs/LAUNCH.md` + `scripts/launch/` (review / export-dev / import-prod; data goes to the git-ignored `launch-data/`).

**Guide fixes (9 Dec 2026).** The 27 "Possible issues" in `docs/guide/flows.md`, each marked fixed or won't fix there. Migrations `0017`–`0017d`: suspension cuts access at once (sessions deleted; every brand/creator policy, RPC, aggregate and storage rule checks `is_active`), `admin_set_account_status` / `admin_remove_brand_member`, one payout per campaign creator on approved_brand or posted (backfilled), `creator_private` row with every creator, niche mapping, projects hidden by default, manual leads, `admin_identity_hits`, `admin_overdue_project_ids`.
- Tests: `supabase/tests/0017_guide_fixes.test.sql` (213 checks, incl. a loop over every table / RPC / bucket for a suspended brand member and creator); vitest for the PDF metadata strip, rate card and deliverable status steps.
- Frontend: pdf-lib strips PDF metadata on every upload (lazy chunk); confirm dialogs on deletes; creator-name warning on brand-facing text; rate card; New lead; brand bell on phones; real admin Profile; brand drawer Projects / Invoices.

**Announcements feed (10 Dec 2026).** Migration `0018_announcements`: `announcements`, `announcement_audience` (creator city/niche filters), `announcement_threads` (one private thread per post + user, read stamps), `announcement_replies` (+ admin-only `announcement_reply_originals`), `announcement_seen`; private bucket `announcement-images` (JPEG/WebP ≤5 MB). No table grants for anon/authenticated at all: users and admin go through definer RPCs only (`announcement_feed_page/get/home_card/my_thread_page/reply/mark_seen/mark_read`, `admin_announcement*`). Audience resolved at read time; user replies masked (P10), 1,000 chars, shared 20/min limit with messages; notify() on first publish, "Notify again", user reply → admins, admin reply → that user. `my_badges()` gains `unread_announcements` (dropped + recreated).
- UI `src/features/announcements`: brand/creator feed + post page (own thread only, sticky composer, 15 s poll), Home card; admin list (status filter, Copy for WhatsApp, publish/unpublish), editor drawer (image re-encoded to JPEG, no EXIF), post page with Seen X / Y, Replies (grouped by user → thread, originals, hide) and Seen by / Not seen. Nav item for all roles (phones: avatar menu / menu / More).
- Tests: `supabase/tests/0018_announcements.test.sql` (96 checks: direct select denied on every table for every role, A/B and brand/creator isolation, forged ids, audience/expiry/drafts, seen admin-only, suspended + anon nothing), `src/features/announcements/announcements.test.ts`. All older SQL tests pass; db lint clean; advisors: only leaked password protection. Not checked in a browser.

## How to create the first admin
Sign up normally, then run in the Supabase SQL editor:
`update public.profiles set role='admin', status='active' where id = (select id from auth.users where email='YOUR_EMAIL');`
