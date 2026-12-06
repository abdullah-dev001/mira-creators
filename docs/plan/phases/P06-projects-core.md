# P06 — Projects core (all 7 services)

**Goal:** admin creates and runs a project of any service type with stages, deliverables and files. Brands see their projects read-only.

**Read:** `schema.md` **0006_projects**, **0007_deliverables_storage**. Screenshot: `desktop/admin-campaign-detail.png`.

## Database
Migrations `0006_projects` (projects, stage history, `valid_stage`, `project_stages()` RPC, `can_see_project`), `0007_deliverables_storage` (deliverables, deliverable_files, buckets + storage policies).

## Frontend
1. **Admin → Projects**: list with filters (service, brand, status, stage), progress bar = stage index / total. "New project" wizard: brand → service → title/dates → service-specific brief fields:
   - influencer: product, goal, audience, cities, platforms, creator count, budget for creator fees, launch date, do's/don'ts
   - smm: platforms, posts per month, reels per month, tone, competitors, monthly theme
   - ugc: product, number of videos, length, hooks/angles, usage rights period
   - tech (ai/shopify/web/app): scope summary, pages/features list, links, deadline
   Store in `projects.brief` (zod schema per service in `features/projects/briefs.ts`).
2. **Project detail (admin)** — layout like the campaign screenshot: header (title, brand, service, status), **StageBar** (click to move stage, confirm), tabs: Overview (brief, dates, owner), Deliverables, Files, Activity (later), Money (later).
3. **Deliverables tab**: list/calendar toggle (calendar view matters for SMM — month grid by `scheduled_for`), add deliverable, add file version (videos: Google Drive public link in `external_url`, shown via the Drive preview embed; images/PDFs ≤ 10 MB to the `deliverables` bucket), status changes, "Send to brand" (status → sent_to_brand). For images, add a watermark on the client (canvas) when creating the `preview_watermarked` file.
4. **Brand view**: Campaigns & projects list + project detail (read-only stage bar, deliverables in `sent_to_brand` with Approve / Request changes → `brand_review_deliverable` RPC). Content library = all `approved_brand`/`published` deliverables with download of final files.
5. Sidebar channels now list active projects (`# slug`).
6. Query keys: `['projects', filters]`, `['project', id]`, `['deliverables', projectId]`, `['project-stages', service]` (staleTime Infinity). Signed URLs: `['file-url', path]` with staleTime 50 min.

## Done when
- [ ] One project of each service can be created and moved through its stages.
- [ ] Brand approves a deliverable; admin sees the decision.
- [ ] Brand cannot see projects of another brand or deliverables not yet sent (test in console).
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
