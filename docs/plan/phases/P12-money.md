# P12 — Money: invoices, payments, payouts

**Goal:** transparent billing (creator fees and agency fee as separate lines) and creator payout tracking.

**Read:** `schema.md` **0011_money**.

## Database
Migration `0011_money`: enums, invoices, invoice_items, payments (+ trigger updating amount_paid/status), payouts, `next_invoice_number()`, `calc_agency_fee()`, buckets `invoices`, `payment-proofs`.

## Frontend — admin (Money)
- **Invoices**: list (status filters, overdue highlight), "New invoice" → choose brand (+ project) → auto lines: one `creator_fee` line per contracted creator (by code) or a single total line, `agency_fee` line from `calc_agency_fee`, extra lines; discount; notes; bank details from app_settings. Statuses draft → sent (generates + stores PDF) → partially_paid / paid. Record payment (amount, method, reference, proof upload). Void.
- **Payouts**: auto-create `pending` payouts when a creator's status becomes `posted` (trigger or button), list by due date, "Mark paid" (method, reference, proof). Totals: owed / paid this month.
- Rule of thumb in UI: warn if paying out creators for a project whose invoice is not paid (advance policy).
- Project detail Money tab: invoice(s), payments, payouts, margin = agency fee.

## Frontend — brand / creator
- Brand **Invoices**: list + detail + PDF download, payment status. Never payouts.
- Creator **Payments**: own payouts (pending/paid, method, date, proof). Never invoices or agency fee.

## Done when
- [ ] Invoice for PKR 1,00,000 creator fees shows agency fee PKR 20,000 and total PKR 1,20,000 (and min fee rule works for small budgets).
- [ ] Partial payment updates status; payout marked paid shows on creator phone.
- [ ] RLS console tests: brand can't read payouts; creator can't read invoices.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
