# P11 — Reports (manual)

**Goal:** admin enters campaign/SMM results by hand (or CSV), adds screenshots, publishes; brand views it on the dashboard and downloads a PDF.

**Read:** `schema.md` **0010_reports**. Screenshot: `desktop/website-service-influencer.png` (section "What your report shows") for the metric list.

## Database
Migration `0010_reports` + view `report_metrics_calc` + bucket `reports`.

## Frontend
- **Admin → project → Reports tab**: create report (period), metrics grid editor (one row per creator/post: platform, views, reach, likes, comments, shares, saves, clicks, promo orders, revenue, spend), CSV import (template download + papaparse), screenshot uploads, summary + highlights, Preview, **Publish** → generate PDF (`@react-pdf/renderer`, brand look: cream page, aubergine headings, logo) → upload to `reports` → status published (+ notification in P13).
- **Brand → Reports**: list; report page with KPI cards (total views, reach, ER, CPV, promo orders, ROAS), per-creator table (code until posted, then post link), simple bar chart (a small chart lib such as `recharts`, or plain SVG bars), screenshots gallery, Download PDF.
- Cache: reports are mostly static → `staleTime: 10 * 60_000`.

## Done when
- [ ] Report with 5 creator rows published and viewable by the brand only; PDF downloads and matches the screen.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
