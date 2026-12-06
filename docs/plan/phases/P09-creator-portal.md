# P09 — Creator portal (complete)

**Goal:** a creator manages their work from the phone.

**Read:** screenshots `desktop/creator-home.png`, `mobile/creator-home-mobile.png`.

## Pages
1. **Home**: greeting, iOS install hint card (real logic in P15, dismiss saved in localStorage), current task card (project, deliverables, post date, fee, promo code with Copy, "Upload draft", "Brief"), new invites, payment summary (pending / paid this month).
2. **Tasks**: active campaigns from `my_campaigns` → task detail: full brief (public part), deliverables checklist, draft upload per deliverable (version history, admin feedback shown), after approval "Add post link" (`published_url`, sets status `posted`).
3. **Invites**: accept/decline (P07).
4. **Payments**: payouts list (wired in P12; EmptyState until then).
5. **Media kit**: the creator's own profile (what brands see: city, niches, tier, follower range, engagement) + editable niches, content styles, city; private fields (handles, payout method/account) editable by the creator in a separate "Private" card.
6. **Profile**: name, phone, password, theme.

Upload UX: **videos = paste a Google Drive link** (short guide: upload to Drive → Share → "Anyone with the link" → Copy link); the app checks the link format and shows a Drive preview. Images/PDFs up to 10 MB upload to Supabase Storage with a progress bar.

## Done when
- [ ] Creator can complete a task end to end on a 390px screen.
- [ ] Creator cannot see other creators, agency fees, budgets or brand staff contacts (console test).
- [ ] Build + lint, PROGRESS.md, commit.
