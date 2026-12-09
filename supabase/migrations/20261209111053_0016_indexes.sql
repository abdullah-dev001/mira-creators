-- P16: indexes for the remaining common filters. Every foreign key already has a covering index
-- (checked against pg_constraint on DEV); what was missing are the "overdue / follow-up" filters of
-- the admin Today view (admin_today), which scanned whole tables. Partial: only open rows.

create index if not exists deliverables_open_due_idx on public.deliverables (due_date)
  where status not in ('approved_brand', 'published', 'cancelled');

create index if not exists invoices_open_due_idx on public.invoices (due_date)
  where status in ('sent', 'partially_paid');

create index if not exists leads_open_follow_up_idx on public.leads (next_follow_up)
  where status not in ('won', 'lost');
