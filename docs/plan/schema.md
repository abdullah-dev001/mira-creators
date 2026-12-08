# Database schema (Supabase / Postgres)

Rules for every migration:
- File name: `supabase/migrations/<timestamp>_<nnnn>_<name>.sql` (create with `supabase migration new nnnn_name`).
- Every table: `id uuid primary key default gen_random_uuid()` (unless noted), `created_at timestamptz not null default now()`, `updated_at` + `set_updated_at` trigger where rows are edited.
- `alter table … enable row level security;` on **every** table in the same migration that creates it. No table without policies.
- Helper functions are `security definer`, `stable`, `set search_path = ''`, and use fully qualified names (`public.profiles`).
- Helpers and trigger functions live in the `private` schema, never exposed to the API. Policies call `(select private.is_admin())`. For each new function: `revoke all … from public`; for helpers used by policies, `grant execute … to authenticated`. Where a later section says `is_admin()`, `my_role()` or `is_active()`, it means `private.…`.
- Money: `numeric(12,2)`, currency always PKR in v1 (`currency text not null default 'PKR'`).
- Seed data for local dev goes in `supabase/seed.sql`, not in migrations (except the fixed `services` rows).
- Read only the section for the migration you are writing.

---

## 0001_base

**Enums**
```
app_role:        admin | brand | creator
account_status:  pending | active | suspended
service_key:     influencer | smm | ugc | ai_automation | shopify | web_dev | app_dev
project_status:  draft | active | on_hold | completed | cancelled
platform:        instagram | tiktok | youtube | facebook | other
lead_status:     new | contacted | demo_booked | proposal_sent | won | lost
```
**Schema `private`:** `usage` granted to `authenticated` only.
**Functions:** `private.set_updated_at()` trigger function.

**app_settings** (single-row key/value, admin only)
`key text pk, value jsonb, updated_at`. Seed keys in seed.sql: `agency_fee_pct=20`, `agency_fee_min=20000`, `invoice_prefix="MC"`, `bank_details={…}`, `non_circumvention_months=12`.
RLS: select/update admin only (policies are created in 0002, after `private.is_admin()` exists).

---

## 0002_profiles_auth

**profiles** — one row per auth user (`id uuid pk references auth.users on delete cascade`)
`role app_role not null, status account_status not null default 'pending', full_name text, phone text, avatar_url text, must_change_password boolean default false, theme text default 'dark', last_seen_at timestamptz`

**Trigger `handle_new_user`** (after insert on `auth.users`): reads `raw_user_meta_data->>'role'`; allows only `brand` or `creator` (anything else → `creator`); inserts profile with `status='pending'`, `full_name` from metadata. **Admin is never created by signup** — set it once by SQL (see P02).

**Trigger `protect_profile_columns`** (before update): for a signed-in caller, nobody changes their **own** `role`, `status` or `must_change_password` (admins included); only an active admin changes them for **other** users. `id` and `created_at` are fixed. No signed-in user (SQL editor, secret key, Supabase Auth) = allowed.

**Trigger `on_auth_user_password_changed`** (on `auth.users`): a real password change sets `must_change_password=false`. When setting a temporary password (P04), set the flag **after** writing the password.

**Helper functions** (schema `private`)
- `private.is_admin() returns boolean` — current user has role admin and status active.
- `private.my_role() returns app_role`
- `private.is_active() returns boolean`

**RLS (profiles)**
- select: own row; admin all.
- update: own row (name, phone, avatar, theme, last_seen_at — enforced by trigger); admin all.
- insert/delete: none from client (trigger and admin only).

Brands and creators never select each other's profiles.

---

## 0003_brands

**brands**
`name text not null, slug text unique, logo_url text, industry text (lawn|pret|skincare|other), city text, website text, instagram_url text, status text default 'active' (lead|active|paused|ended), notes_internal text`

**brand_members**
`brand_id uuid fk brands on delete cascade, user_id uuid fk profiles on delete cascade, member_role text default 'member' (owner|member), primary key (brand_id, user_id)`

**Helpers:** `my_brand_ids() returns setof uuid`, `is_brand_member(p_brand uuid) returns boolean`.

**RLS**
- brands: select → admin, or member of that brand, or (later, 0008) a creator contracted on that brand's project (name/logo only — use the view `brand_public`).
- brands: insert/update/delete → admin.
- brand_members: select → admin or own rows; write → admin.
- **View `brand_public`** (`security_invoker = false`, owned by postgres): `id, name, logo_url, instagram_url` — what creators may see. `notes_internal` never leaves admin.

---

## 0004_creators

**creators** — only non-identifying data (safe to show brands once on a shortlist)
`user_id uuid unique null fk profiles (null = creator added by admin, not signed up yet), code text unique not null (e.g. 'LH-07', generated: city prefix + number), city text, niches text[] (lawn, pret, skincare, makeup, grwm, ugc…), platforms platform[], tier text (nano|micro|macro), follower_range text ('25k–40k'), engagement_rate numeric(5,2), audience_women_pct int, audience_top_cities text[], content_styles text[], vetted boolean default false, status text default 'active' (applicant|active|paused|blocked), rating int (1–5, admin only — put in creator_private if brands must not see it)`

**creator_private** — identifying + payment data (admin and the creator themself only)
`creator_id uuid pk fk creators on delete cascade, legal_name text, instagram_handle text, tiktok_handle text, youtube_url text, followers_exact jsonb ({"instagram": 31200}), phone text, email text, payout_method text (jazzcash|easypaisa|bank|payoneer), payout_account jsonb, cnic_last4 text, rate_card jsonb, admin_notes text, rating int`

**Helper:** `my_creator_id() returns uuid`.

**RLS**
- creators: select → admin; the creator (own row); a brand member only for creators on that brand's project shortlist where `visible_to_brand = true` (policy added in 0008 when `campaign_creators` exists). update → admin; creator may update own `niches, content_styles, city`. insert/delete → admin.
- creator_private: select/update → admin or own row (creator cannot edit `admin_notes`, `rating` — trigger). **No brand policy at all.**

**Storage:** buckets `avatars` (public read, owner write) and `brand-logos` (public read, admin write).

---

## 0005_services_leads

**services** (fixed reference rows inserted in this migration)
`key service_key pk, name text, tagline text, is_core boolean, sort int`
Rows: influencer (Influencer Marketing, core), smm (Social Media Management, core), ugc (UGC Videos, core), ai_automation (AI Automation), shopify (Shopify Store Setup), web_dev (Web Development), app_dev (App Development).
RLS: select → everyone (anon included); write → admin.

**brand_services** — what each brand has bought
`brand_id fk, service_key fk, status text (active|paused|ended), started_at date, ended_at date, primary key (brand_id, service_key)`
RLS: select → admin or brand member; write → admin. Locked = any service with no `active` row.

**service_teasers** — the line shown on a locked card
`brand_id fk, service_key fk, headline text ('340 DMs last month'), body text, is_visible boolean default true, unique (brand_id, service_key)`
RLS: select → admin or brand member (visible only); write → admin.

**leads**
`brand_id uuid null fk (set when an existing brand clicks Demo), source text (website_brief|locked_service|creator_referral|whatsapp|manual), service_key service_key null, name text, company text, email text, phone text, city text, budget_range text, message text, status lead_status default 'new', utm jsonb, assigned_to uuid null, next_follow_up date`
RLS: select/update/delete → admin. insert → brand member for own brand with `source='locked_service'`. Public website inserts go through the `submit-lead` edge function (P14), never directly from anon.

---

## 0006_projects

**projects** — one row per piece of work for any of the 7 services
`brand_id fk not null, service_key service_key not null, title text, slug text (for '# summer-lawn-launch' channel name), status project_status default 'draft', stage text not null, start_date date, due_date date, owner_id uuid fk profiles (admin), brief jsonb (service-specific fields), budget_creator_fees numeric, agency_fee_pct numeric default 20, agency_fee_min numeric default 20000, visible_to_brand boolean default true, archived_at timestamptz`

**Stages per service** (function `valid_stage(service_key, text) returns boolean` + check trigger; keep the lists in one SQL function so the app can read them via RPC `project_stages(service_key)`):
- influencer: `brief → proposal → shortlist → contracting → drafts → live → report → closed`
- smm: `onboarding → calendar → production → approval → scheduled → reporting` (repeats monthly)
- ugc: `brief → scripting → shooting → editing → review → delivered`
- ai_automation / shopify / web_dev / app_dev: `discovery → design → build → review → launched → maintenance`

**project_stage_history** `project_id fk, from_stage, to_stage, changed_by, changed_at` (insert by trigger on stage change).

**Helper:** `can_see_project(p_project uuid) returns boolean` → admin, or brand member of `projects.brand_id` and `visible_to_brand`, or creator with a `campaign_creators` row on it in status ≥ `invited` (added in 0008).

**RLS:** select → `can_see_project(id)`; insert/update/delete → admin.

---

## 0007_deliverables_storage

**deliverables** — anything produced: a reel, a story set, a UGC video, a design, a calendar post, a web page milestone
`project_id fk not null, campaign_creator_id uuid null (fk added in 0008), kind text (reel|story_set|post|ugc_video|static_design|carousel|caption|page|milestone|other), title text, platform platform null, scheduled_for timestamptz null, caption text, due_date date, status text default 'pending' (pending|submitted|in_review|changes_requested|approved_internal|sent_to_brand|approved_brand|published|cancelled), current_version int default 0, published_url text, published_at timestamptz, brand_feedback text, internal_feedback text`

**deliverable_files**
`deliverable_id fk, version int, storage_path text null, external_url text null (Google Drive public link — **all videos go here**, see decision D-14), kind text (draft|final|preview_watermarked|thumbnail), mime text, size_bytes bigint, uploaded_by uuid, note text`

**Storage buckets (all private)** and path rules:
| Bucket | Path | Who can read | Who can write |
|---|---|---|---|
| `deliverables` | `{project_id}/{deliverable_id}/{version}-{uuid}.{ext}` | admin; brand member of project (only `preview_watermarked`/`final` files after `sent_to_brand`); the creator who uploaded | admin; creator for own deliverable (0008) |
| `creator-samples` | `{creator_id}/{uuid}.{ext}` (watermarked by admin before upload) | admin; brand member if creator is on their visible shortlist (0008) | admin |

Use signed URLs (expires in 1 hour). **Videos are never uploaded to Supabase Storage.** The uploader puts the video on Google Drive with sharing set to "Anyone with the link can view" and pastes the link; the app saves it in `external_url`, validates it is a `drive.google.com` link, and shows it with the Drive preview embed (`https://drive.google.com/file/d/<id>/preview`). Supabase Storage holds only images, PDFs and small files (≤ 10 MB, enforced in the bucket settings). **Anti-bypass:** a Drive link shows the owner's name/email when opened, so a creator's own Drive link is visible to admin only. Before "Send to brand", admin copies the video into Mira's own Drive (folder per brand/project) and saves that link as the `preview_watermarked`/`final` file row; brands only ever receive links owned by Mira's Drive account.

**RLS:** deliverables select → `can_see_project(project_id)` with extra rule for brands: status in (`sent_to_brand`, `approved_brand`, `published`). Brand may update only `status` (→ approved_brand / changes_requested) and `brand_feedback` via RPC `brand_review_deliverable(id, decision, feedback)`. Everything else admin.

---

## 0008_campaign_creators

**Enum `cc_status`:** `suggested | shortlisted | brand_approved | brand_passed | invited | accepted | declined | contracted | drafting | draft_submitted | changes_requested | draft_approved | posted | reported | paid | dropped`

**campaign_creators**
`project_id fk (service_key must be influencer or ugc), creator_id fk, status cc_status default 'suggested', visible_to_brand boolean default false, creator_fee numeric(12,2), deliverables_summary text ('1 reel + 3 stories'), post_by date, promo_code text, brief_override text, brand_decided_by uuid, brand_decided_at timestamptz, invited_at, responded_at, contracted_at, notes_internal text, unique (project_id, creator_id)`

**Brand-facing RPC `brand_shortlist(p_project uuid)`** (security definer): returns rows only if caller is a member of the project's brand; columns: `cc_id, code, city, niches, tier, follower_range, engagement_rate, audience_women_pct, creator_fee, deliverables_summary, status, sample_paths[]`. No handles, names, user ids or creator_private fields.

**RPC `brand_decide_creator(cc_id, decision 'approve'|'pass')`** — brand member only, status must be `shortlisted`.

**RPC `creator_respond_invite(cc_id, decision 'accept'|'decline')`** — the creator only, status must be `invited`.

**RLS**
- campaign_creators: select → admin; creator own rows with status ≥ `invited` (columns `notes_internal` hidden: expose via view `my_campaigns` instead of table select); brand → no direct select (use RPC). write → admin (+ the two RPCs).
- Adds creator policies to `deliverables` and storage `deliverables` (own `campaign_creator_id`), brand policy to `creators`/`creator-samples` via shortlist, creator access to `brand_public`.

**Creator view `my_campaigns`**: `cc_id, project title, brand name + logo (from brand_public), status, creator_fee, deliverables_summary, post_by, promo_code, brief (project.brief public part + brief_override)`. Never agency fee, budget or other creators.

---

## 0009_messages

**threads**
`kind text not null (brand_admin | creator_admin), brand_id uuid null, creator_id uuid null, project_id uuid null, subject text, last_message_at timestamptz, archived boolean default false`
Check: `(kind='brand_admin' and brand_id is not null and creator_id is null) or (kind='creator_admin' and creator_id is not null and brand_id is null)` → a brand↔creator thread **cannot exist**.

**messages** `thread_id fk, sender_id uuid, body text, attachments jsonb ([{path, name, size}]), was_masked boolean default false`

**message_originals** (admin only) `message_id pk fk, original_body text` — stored when masking changed the text.

**thread_reads** `thread_id, user_id, last_read_at, primary key (thread_id, user_id)`

**Trigger `mask_contact_info`** (before insert on messages, when sender is not admin): replaces phone numbers (`03xx…`, `+92…`, 10+ digit runs), emails, `@handles`, and URLs (instagram, tiktok, wa.me, http…) with `[hidden by Mira]`; saves the original to `message_originals`; sets `was_masked`.

**RLS:** threads/messages select → admin; brand member when `kind='brand_admin'` and own brand; creator when `kind='creator_admin'` and own creator id. insert message → same parties, `sender_id = auth.uid()`. Unread count via RPC `my_unread_counts()`.

Storage bucket `message-files` (private) path `{thread_id}/{uuid}.{ext}`, same parties.

---

## 0010_reports

**reports** `project_id fk, title, period_start date, period_end date, status text (draft|published), summary text, highlights jsonb, pdf_path text, published_at`
**report_metrics** `report_id fk, campaign_creator_id uuid null, deliverable_id uuid null, platform, label text (creator code or post name), views int, reach int, impressions int, likes int, comments int, shares int, saves int, link_clicks int, profile_visits int, promo_orders int, promo_revenue numeric, spend numeric, notes text`
**report_files** `report_id fk, storage_path, caption, sort int` (screenshots of insights)
**View `report_metrics_calc`**: adds `engagement_rate = (likes+comments+shares+saves)/nullif(reach,0)`, `cpv = spend/nullif(views,0)`, `roas = promo_revenue/nullif(spend,0)`.
Bucket `reports` (private).
**RLS:** admin all; brand member select only `published` reports of own projects. Creators: none in v1.
In brand-facing reports the creator label is the **code** until the post is published; after publishing, the post URL is shown (it is public anyway).

---

## 0011_money

**Enums:** `invoice_status: draft | sent | partially_paid | paid | void`, `payout_status: pending | scheduled | paid | failed | cancelled`

**invoices** `number text unique (MC-2026-0001 from sequence + function next_invoice_number()), brand_id fk, project_id uuid null, status invoice_status default 'draft', issue_date, due_date, creator_fees_total numeric, agency_fee numeric, other_total numeric, discount numeric default 0, total numeric, amount_paid numeric default 0, notes text, pdf_path text, sent_at`
**invoice_items** `invoice_id fk, kind text (creator_fee|agency_fee|service|expense|other), description, qty numeric default 1, unit_price numeric, amount numeric, sort int`
Agency fee rule (function `calc_agency_fee(creator_fees)`): `greatest(creator_fees * pct/100, min)` from app_settings / project override. Creator fees and agency fee are **separate line items**.
**payments** `invoice_id fk, amount, method text (bank|jazzcash|easypaisa|payoneer|cash|other), reference text, received_at date, proof_path text, recorded_by uuid` — trigger updates `invoices.amount_paid` and status.
**payouts** `creator_id fk, campaign_creator_id uuid null, project_id uuid null, amount, status payout_status default 'pending', method, reference, due_date, paid_at, proof_path, note`
Buckets `invoices`, `payment-proofs` (private).
**RLS:** invoices/items/payments → admin all; brand member select own brand where status <> 'draft'. payouts → admin all; creator select own. **Brands never see payouts; creators never see invoices or agency fees.**

---

## 0012_notifications_activity

**notifications** `user_id fk, type text, title text, body text, link text (in-app route), read_at timestamptz` — index `(user_id, read_at, created_at desc)`.
Created by `security definer` functions called from triggers, e.g.:
- shortlist made visible → brand members: "3 creators need your approval"
- `brand_decide_creator` → admins
- invite sent → creator
- draft submitted → admins; sent_to_brand → brand members; approved/changes → creator
- report published → brand members
- invoice sent → brand members; payout paid → creator
- new message → other party
- new lead → admins
RLS: select/update (`read_at` only) own rows; insert only via functions.

**activity_log** `actor_id, entity_type text, entity_id uuid, project_id uuid null, action text, meta jsonb` — written by the same triggers. RLS: admin all; brand member select rows of own projects where `action` in a public allow-list (stage changes, approvals, report published).

(Optional later: Supabase Database Webhook / `pg_net` → edge function `send-email` for email copies.)

---

## 0013_website

**creator_applications** `full_name, city, instagram_handle, tiktok_handle, followers text, niches text[], phone, email, message, status text (new|reviewing|accepted|rejected), creator_id uuid null` — admin only; inserted by edge function `submit-creator-application`.
`leads` gets `utm jsonb` and `page text` if not added before.
Rate limit + spam: Cloudflare Turnstile token checked in the edge function; honeypot field.

---

## 0014+ (hardening)

Indexes on every FK and on `(status)`, `(brand_id, status)`, `(project_id)`; run `supabase db lint` and the Supabase advisors (security + performance) and fix every warning; pgTAP tests in `supabase/tests/` (see P16).
