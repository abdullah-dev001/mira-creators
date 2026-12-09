-- Found by 0017_guide_fixes.test.sql: with a suspended account these still answered.
-- The totals RPCs returned a row of zeros (no data, but not "nothing"); a member still read their
-- own brand_members row. All now answer only while the account is active.

drop policy brand_members_select on public.brand_members;
create policy brand_members_select on public.brand_members for select to authenticated
  using ((select private.is_admin())
         or (user_id = (select auth.uid()) and (select private.is_active())));

create or replace function private.brand_invoice_summary()
returns table (unpaid_count int, balance numeric, overdue_count int)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int, coalesce(sum(i.total - i.amount_paid), 0),
         (count(*) filter (where i.due_date < current_date))::int
  from public.invoices i
  where i.status in ('sent', 'partially_paid') and i.brand_id in (select private.my_brand_ids())
  having private.is_active();
$$;

create or replace function private.my_campaign_totals()
returns table (invited int, pending_count int, pending_fees numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) filter (where cc.status = 'invited')::int,
         count(*) filter (where cc.status in ('contracted', 'drafting', 'draft_submitted',
                                              'changes_requested', 'draft_approved', 'posted',
                                              'reported') and cc.creator_fee is not null)::int,
         coalesce(sum(cc.creator_fee) filter (where cc.status in (
           'contracted', 'drafting', 'draft_submitted', 'changes_requested', 'draft_approved',
           'posted', 'reported')), 0)
  from public.campaign_creators cc
  where cc.creator_id = private.my_creator_id()
    and private.my_role() = 'creator'
  having private.is_active();
$$;

create or replace function private.my_payout_totals()
returns table (pending numeric, paid_this_month numeric, paid_total numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(po.amount) filter (where po.status in ('pending', 'scheduled', 'failed')), 0),
         coalesce(sum(po.amount) filter (
           where po.status = 'paid'
             and (po.paid_at at time zone 'Asia/Karachi') >=
                 date_trunc('month', now() at time zone 'Asia/Karachi')), 0),
         coalesce(sum(po.amount) filter (where po.status = 'paid'), 0)
  from public.payouts po
  where po.creator_id = private.my_creator_id() and private.my_role() = 'creator'
  having private.is_active();
$$;

create or replace function private.my_unread_counts()
returns table (unread_messages int, unread_threads int)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(l.unread), 0)::int, count(*) filter (where l.unread > 0)::int
  from private.list_threads() l
  where not l.archived
  having private.is_active();
$$;
