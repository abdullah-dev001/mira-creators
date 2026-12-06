# P07 — Influencer campaign flow (anonymized shortlist)

**Goal:** the core business flow: admin shortlists creators → brand approves anonymized cards → creators are invited, accept, get contracted, submit drafts, post, and get reported/paid.

**Read:** `schema.md` **0008_campaign_creators**. Screenshots: `desktop/admin-campaign-detail.png`, `desktop/brand-approvals.png`, `mobile/brand-approvals-mobile.png`.

## Database
Migration `0008_campaign_creators`: enum, table, RPCs `brand_shortlist`, `brand_decide_creator`, `creator_respond_invite`, view `my_campaigns`, extra policies on creators / creator-samples / deliverables / storage / projects (`can_see_project` creator branch).
Status transition guard: function `cc_transition_allowed(from, to, actor_role)`; trigger rejects illegal jumps.

## Frontend — admin (campaign detail, influencer projects)
- **Creators tab**: "Add creators" picker (filters from P04) → rows in `suggested`; set fee, deliverables summary, post-by date, promo code (auto `BRAND-CODE`, e.g. `NOOR-LH07`). Upload watermarked samples per creator.
- "Share shortlist with brand" → selected rows `shortlisted` + `visible_to_brand=true`; project stage → shortlist.
- After brand decisions: "Invite approved creators" → `invited`. Track accepted/declined. "Mark contracted" (after the creator agreement incl. non-circumvention is signed outside the app; store the date).
- Each contracted creator gets deliverables auto-created from the summary (e.g. 1 reel + 3 stories).
- Money panel: creator fees total, agency fee via `calc_agency_fee` (20%, min PKR 20,000), grand total — shown **separately**, same as the screenshot.

## Frontend — brand
- **Approvals page** (desktop grid / mobile swipe-style stack): `brand_shortlist` cards → code, city, niches, tier, follower range, ER, % women, fee, deliverables, watermarked sample (signed URL, `controlsList="nodownload"`, `onContextMenu` prevented, overlay "Mira." watermark). Approve / Pass with optimistic update (`setQueryData`, rollback on error).
- Brand home badge: count of pending approvals.

## Frontend — creator (minimal here, full portal in P09)
- Invites list from `my_campaigns` with status `invited` → Accept / Decline via RPC.

## Done when
- [ ] Full path works with seed data: suggest → share → brand approve 3 / pass 1 → invite → creator accepts → contracted → deliverables created.
- [ ] Network tab check: no handle, name, user id or phone ever reaches the brand's browser.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
