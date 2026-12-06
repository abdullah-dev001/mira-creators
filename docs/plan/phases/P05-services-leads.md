# P05 — Services, locked cards and leads

**Goal:** each brand sees its active services and the rest as locked upsell cards; clicking "Demo / Quote" creates a lead admin can follow up.

**Read:** `schema.md` **0005_services_leads**. Screenshot: `desktop/brand-approvals.png` (right panel "Your services"), `mobile/brand-approvals-mobile.png` (locked card).

## Database
Migration `0005_services_leads` (services rows, brand_services, service_teasers, leads, RLS). RPC `request_service_demo(p_service service_key, p_message text)` → inserts lead with `source='locked_service'`, `brand_id` = caller's brand, returns id (prevents duplicate open leads for same brand+service).

## Frontend
- **Brand → Services page** + compact panel on brand home: active services (with link to their project), locked services with teaser `headline/body` (fallback generic copy per service), button → confirm sheet (optional message) → `request_service_demo` → toast "We'll message you within a day".
- **Admin → Brand detail → Services tab**: toggle services active/paused/ended, edit teaser per locked service.
- **Admin → Brands & leads → Leads**: pipeline list (new, contacted, demo_booked, proposal_sent, won, lost), filters by source/service, lead detail drawer with status change, next follow-up date, notes, "Convert to brand" (creates brand from lead).
- Cache: `['services']` staleTime 1 day; `['brand-services', brandId]`; `['leads', filters]`.

## Done when
- [ ] Brand sees exactly its active services; others locked with teaser.
- [ ] Demo click creates one lead; second click shows "Already requested".
- [ ] Admin moves the lead through statuses.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
