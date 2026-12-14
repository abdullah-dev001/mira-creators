-- Money checks (0014): fee rule + DB totals, gap-free numbers, issued invoices locked, payments and
-- payouts void-only with history, brand/creator isolation, anon nothing.
-- Run:  npx supabase db query --remote -f supabase/tests/0014_money.test.sql
-- Passes when the result is "all tests passed"; any failure stops with "FAIL: ...". Rolled back.
begin;
-- These tests assume visible projects (the default before 0017).
alter table public.projects alter column visible_to_brand set default true;
set local role postgres;

create function public.t_check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL: %', label; end if;
end;
$$;

create function public.t_raises(stmt text, code text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = code then return; end if;
    raise exception 'FAIL: % (got % %)', label, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (statement was allowed)', label;
end;
$$;

-- Expects no rows written (RLS) or a refusal.
create function public.t_no_write(stmt text, label text) returns void language plpgsql as $$
declare n int;
begin
  begin
    execute stmt;
    get diagnostics n = row_count;
  exception when others then
    if sqlstate in ('42501', 'P0001') then return; end if;
    raise exception 'FAIL: % (got % %)', label, sqlstate, sqlerrm;
  end;
  if n > 0 then raise exception 'FAIL: % (% rows written)', label, n; end if;
end;
$$;

create function public.t_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

grant all on function public.t_check(boolean, text), public.t_raises(text, text, text),
  public.t_no_write(text, text), public.t_as(text) to anon, authenticated;

-- Fee rule (D-04) -----------------------------------------------------------------------------------
select public.t_check(public.calc_agency_fee(100000) = 20000, 'fee: 1,00,000 → 20,000');
select public.t_check(public.calc_agency_fee(60000) = 20000, 'fee: 60,000 → 20,000 (minimum)');
select public.t_check(public.calc_agency_fee(150000) = 30000, 'fee: 1,50,000 → 30,000');
select public.t_check(public.calc_agency_fee(300000) = 60000, 'fee: 3,00,000 → 60,000');
select public.t_check(public.calc_agency_fee(0) = 0, 'fee: no creator fees → 0');

-- Static: brand/creator RPCs carry no internal columns ----------------------------------------------
select public.t_check(
  pg_get_function_result(p.oid) !~* '(internal|override|agency_fee_pct|agency_fee_min|recorded_by|proof|payout|creator_id|void_reason|issued_by)',
  'no internal columns in ' || p.proname)
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('brand_invoices_page', 'brand_invoice', 'brand_invoice_items', 'brand_invoice_payments');
select public.t_check(
  pg_get_function_result(p.oid) !~* '(agency_fee|invoice|creator_id|note|void_reason|paid_by|legal_name|payout_account)',
  'no invoice/Mira fee columns in ' || p.proname)
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname in ('my_payouts_page', 'my_payout_totals');

-- Data: 1 admin, 2 brand A, 3 brand B, 4 creator A, 5 creator B -------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f914-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p14-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' when n in (4, 5) then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f914-000000000001';
update public.profiles set status = 'active'
  where id::text like '00000000-0000-4000-f914-00000000000_' and right(id::text, 1) in ('2','3','4','5');

insert into public.brands (id, name) values
  ('00000000-0000-4000-d914-00000000000a', 'P14 Brand A'),
  ('00000000-0000-4000-d914-00000000000b', 'P14 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d914-00000000000a', '00000000-0000-4000-f914-000000000002', 'owner'),
  ('00000000-0000-4000-d914-00000000000b', '00000000-0000-4000-f914-000000000003', 'owner');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e914-0000000000c1', '00000000-0000-4000-f914-000000000004', 'XX-00', 'Lahore', 'active');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e914-0000000000c2', '00000000-0000-4000-f914-000000000005', 'XX-00', 'Lahore', 'active');
insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a914-00000000000a', '00000000-0000-4000-d914-00000000000a', 'influencer',
   'P14 Campaign A', '{"product": "Lawn"}'),
  ('00000000-0000-4000-a914-00000000000b', '00000000-0000-4000-d914-00000000000b', 'influencer',
   'P14 Campaign B', '{"product": "Pret"}');
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status, visible_to_brand, creator_fee) values
  ('00000000-0000-4000-b914-0000000000a1', '00000000-0000-4000-a914-00000000000a',
   '00000000-0000-4000-e914-0000000000c1', 'contracted', true, 60000),
  ('00000000-0000-4000-b914-0000000000a2', '00000000-0000-4000-a914-00000000000a',
   '00000000-0000-4000-e914-0000000000c2', 'contracted', true, 40000);
alter table public.campaign_creators enable trigger guard_campaign_creator;

set local role authenticated;

-- Admin: invoice A ----------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f914-000000000001');
insert into public.invoices (id, brand_id, project_id, total, amount_paid, status, number) values
  ('00000000-0000-4000-c914-0000000000a1', '00000000-0000-4000-d914-00000000000a',
   '00000000-0000-4000-a914-00000000000a', 1, 999, 'paid', 'MIRA-2026-9999');
select public.t_check(status = 'draft' and number is null and total = 0 and amount_paid = 0,
  'insert: client-set status/number/totals ignored')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';
select public.t_check(public.admin_invoice_creator_lines('00000000-0000-4000-c914-0000000000a1') = 2,
  'creator lines: one per contracted creator');
select public.t_check(
  (select count(*) from public.invoice_items where invoice_id = '00000000-0000-4000-c914-0000000000a1'
     and kind = 'creator_fee' and description ~ '^Creator fee — [A-Z]{2}-[0-9]{2,}$') = 2,
  'creator lines are labelled by code');
select public.t_check(creator_fees_total = 100000 and agency_fee = 20000 and total = 120000,
  'invoice: 1,00,000 fees + 20,000 Mira fee = 1,20,000 (computed in DB)')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';
select public.t_check(
  (select count(*) from public.invoice_items where invoice_id = '00000000-0000-4000-c914-0000000000a1'
     and kind = 'agency_fee' and amount = 20000) = 1, 'Mira fee is its own line');
select public.t_raises($$insert into public.invoice_items (invoice_id, kind, description, unit_price)
  values ('00000000-0000-4000-c914-0000000000a1', 'agency_fee', 'x', 1)$$, 'P0001',
  'Mira fee line cannot be written by the client');
select public.t_raises($$update public.invoices set agency_fee_override = 5000
  where id = '00000000-0000-4000-c914-0000000000a1'$$, '23514', 'override needs a reason');
update public.invoices set total = 1 where id = '00000000-0000-4000-c914-0000000000a1';
select public.t_check(total = 120000, 'client cannot write totals')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';
insert into public.invoice_items (invoice_id, kind, description, qty, unit_price) values
  ('00000000-0000-4000-c914-0000000000a1', 'expense', 'Product shipping', 2, 2500);
select public.t_check(other_total = 5000 and total = 125000, 'extra line counted, Mira fee unchanged')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';

-- Small budget: minimum applies.
insert into public.invoices (id, brand_id) values
  ('00000000-0000-4000-c914-0000000000a2', '00000000-0000-4000-d914-00000000000a');
insert into public.invoice_items (invoice_id, kind, description, unit_price) values
  ('00000000-0000-4000-c914-0000000000a2', 'creator_fee', 'Creator fees — 2 creators', 30000);
select public.t_check(agency_fee = 20000 and total = 50000, 'minimum Mira fee on a small budget')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a2';

-- Issue: sequential numbers, no gaps.
select public.admin_issue_invoice('00000000-0000-4000-c914-0000000000a1', '2026-12-09', '2026-12-16');
select public.admin_issue_invoice('00000000-0000-4000-c914-0000000000a2', '2026-12-09', null);
select public.t_check(
  (select split_part(number, '-', 3)::int from public.invoices where id = '00000000-0000-4000-c914-0000000000a2')
  = (select split_part(number, '-', 3)::int from public.invoices where id = '00000000-0000-4000-c914-0000000000a1') + 1
  and (select number from public.invoices where id = '00000000-0000-4000-c914-0000000000a1') ~ '^[A-Z]+-2026-[0-9]{4,}$',
  'issue: consecutive numbers PREFIX-2026-NNNN');
-- A repeated call (double-click, retry) returns the same invoice and takes no new number.
select public.t_check(
  public.admin_issue_invoice('00000000-0000-4000-c914-0000000000a1')
  = (select number from public.invoices where id = '00000000-0000-4000-c914-0000000000a1')
  and (select issue_date from public.invoices where id = '00000000-0000-4000-c914-0000000000a1') = '2026-12-09'
  and (select split_part(number, '-', 3)::int from public.invoices where id = '00000000-0000-4000-c914-0000000000a2')
    = (select split_part(number, '-', 3)::int from public.invoices where id = '00000000-0000-4000-c914-0000000000a1') + 1,
  'issue twice: same number, nothing changes');

-- Locked after issue.
select public.t_raises($$update public.invoices set discount = 100
  where id = '00000000-0000-4000-c914-0000000000a1'$$, 'P0001', 'issued invoice cannot be edited');
select public.t_raises($$update public.invoices set notes = 'x'
  where id = '00000000-0000-4000-c914-0000000000a1'$$, 'P0001', 'issued invoice notes locked');
select public.t_raises($$update public.invoice_items set unit_price = 1
  where invoice_id = '00000000-0000-4000-c914-0000000000a1'$$, 'P0001', 'issued invoice lines locked');
select public.t_raises($$delete from public.invoice_items
  where invoice_id = '00000000-0000-4000-c914-0000000000a1'$$, 'P0001', 'issued invoice lines not deletable');
select public.t_no_write($$delete from public.invoices
  where id = '00000000-0000-4000-c914-0000000000a1'$$, 'issued invoice not deletable');

-- Payments: partial → paid; void-only; status follows.
insert into storage.objects (bucket_id, name) values ('invoices',
  '00000000-0000-4000-c914-0000000000a1/00000000-0000-4000-9914-000000000001.pdf');
select public.admin_set_invoice_pdf('00000000-0000-4000-c914-0000000000a1',
  '00000000-0000-4000-c914-0000000000a1/00000000-0000-4000-9914-000000000001.pdf');
select public.t_raises($$select public.admin_set_invoice_pdf('00000000-0000-4000-c914-0000000000a1',
  '00000000-0000-4000-c914-0000000000a1/00000000-0000-4000-9914-000000000001.pdf')$$, 'P0001',
  'PDF set once');
insert into public.payments (id, invoice_id, amount, method) values
  ('00000000-0000-4000-9914-0000000000f1', '00000000-0000-4000-c914-0000000000a1', 60000, 'bank');
select public.t_check(status = 'partially_paid' and amount_paid = 60000, 'partial payment → partially_paid')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';
select public.t_raises($$insert into public.payments (invoice_id, amount, method) values
  ('00000000-0000-4000-c914-0000000000a1', 70000, 'bank')$$, 'P0001', 'overpayment refused');
select public.t_raises($$update public.payments set amount = 1
  where id = '00000000-0000-4000-9914-0000000000f1'$$, 'P0001', 'payment amount locked');
select public.t_raises($$delete from public.payments where id = '00000000-0000-4000-9914-0000000000f1'$$,
  '42501', 'payments never deleted');
select public.t_raises($$update public.invoices set status = 'void', void_reason = 'wrong lines'
  where id = '00000000-0000-4000-c914-0000000000a1'$$, 'P0001', 'cannot void a paid-into invoice');
update public.payments set voided_at = now(), void_reason = 'bounced cheque'
  where id = '00000000-0000-4000-9914-0000000000f1';
select public.t_check(status = 'sent' and amount_paid = 0, 'voided payment excluded from totals')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';
select public.t_check(exists (select 1 from public.payments
  where id = '00000000-0000-4000-9914-0000000000f1' and voided_at is not null), 'voided payment kept');
select public.t_raises($$update public.payments set voided_at = null
  where id = '00000000-0000-4000-9914-0000000000f1'$$, 'P0001', 'void cannot be undone');
insert into public.payments (invoice_id, amount, method) values
  ('00000000-0000-4000-c914-0000000000a1', 65000, 'jazzcash'),
  ('00000000-0000-4000-c914-0000000000a1', 60000, 'bank');
select public.t_check(status = 'paid' and amount_paid = 125000, 'full payment → paid')
from public.invoices where id = '00000000-0000-4000-c914-0000000000a1';
select public.t_check((select count(*) from public.money_events
  where row_id = '00000000-0000-4000-9914-0000000000f1') = 2, 'log keeps payment insert + void');
select public.t_check((select count(*) from public.admin_project_paid_ratio('00000000-0000-4000-a914-00000000000a')
  where ratio = 1) = 1, 'paid ratio for D-18 warning');

-- Void + replace: history kept, new draft links to the old one.
select public.t_raises($$update public.invoices set status = 'void'
  where id = '00000000-0000-4000-c914-0000000000a2'$$, '23514', 'void needs a reason');
update public.invoices set status = 'void', void_reason = 'wrong amount'
  where id = '00000000-0000-4000-c914-0000000000a2';
select public.t_check(public.admin_replace_invoice('00000000-0000-4000-c914-0000000000a2') is not null,
  'replace creates a draft');
select public.t_check((select total from public.invoices
  where replaces_invoice_id = '00000000-0000-4000-c914-0000000000a2') = 50000, 'replacement recomputed');

-- Invoice for brand B (issued).
insert into public.invoices (id, brand_id) values
  ('00000000-0000-4000-c914-0000000000b1', '00000000-0000-4000-d914-00000000000b');
insert into public.invoice_items (invoice_id, kind, description, unit_price) values
  ('00000000-0000-4000-c914-0000000000b1', 'service', 'SMM retainer', 60000);
select public.admin_issue_invoice('00000000-0000-4000-c914-0000000000b1');
-- A draft for brand A that must stay hidden.
insert into public.invoices (id, brand_id, internal_notes) values
  ('00000000-0000-4000-c914-0000000000a3', '00000000-0000-4000-d914-00000000000a', 'internal secret');

-- Payouts: auto on posted, void-only, paid shows to the creator.
set local role postgres;
alter table public.campaign_creators disable trigger guard_campaign_creator;
update public.campaign_creators set status = 'posted' where id = '00000000-0000-4000-b914-0000000000a1';
alter table public.campaign_creators enable trigger guard_campaign_creator;
set local role authenticated;
select public.t_check((select count(*) from public.payouts
  where campaign_creator_id = '00000000-0000-4000-b914-0000000000a1' and status = 'pending'
    and amount = 60000) = 1, 'payout created when the creator posts');
insert into public.payouts (id, creator_id, amount, note) values
  ('00000000-0000-4000-9914-0000000000e2', '00000000-0000-4000-e914-0000000000c2', 40000, 'internal');
select public.t_raises($$update public.payouts set status = 'paid'
  where campaign_creator_id = '00000000-0000-4000-b914-0000000000a1'$$, '23514', 'paid needs a method');
update public.payouts set status = 'paid', method = 'jazzcash', reference = 'TX1'
  where campaign_creator_id = '00000000-0000-4000-b914-0000000000a1';
select public.t_check(paid_at is not null and paid_by = '00000000-0000-4000-f914-000000000001',
  'paid stamps who/when') from public.payouts where campaign_creator_id = '00000000-0000-4000-b914-0000000000a1';
select public.t_raises($$update public.payouts set amount = 1
  where campaign_creator_id = '00000000-0000-4000-b914-0000000000a1'$$, 'P0001', 'paid payout locked');
select public.t_raises($$delete from public.payouts$$, '42501', 'payouts never deleted');
select public.t_raises($$update public.payouts set status = 'cancelled'
  where id = '00000000-0000-4000-9914-0000000000e2'$$, '23514', 'cancel needs a reason');

insert into public.invoices (id, brand_id) values
  ('00000000-0000-4000-c914-0000000000a9', '00000000-0000-4000-d914-00000000000a');
insert into public.invoice_items (invoice_id, kind, description, unit_price) values
  ('00000000-0000-4000-c914-0000000000a9', 'creator_fee', 'Creator fees', 50000);
delete from public.invoices where id = '00000000-0000-4000-c914-0000000000a9';
select public.t_check(not exists (select 1 from public.invoices where id = '00000000-0000-4000-c914-0000000000a9'),
  'draft with a Mira fee line can be deleted');

-- Brand A ---------------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f914-000000000002');
select public.t_check((select count(*) from public.brand_invoices_page(null, null, 100)) = 2
  and not exists (select 1 from public.brand_invoices_page(null, null, 100)
                  where id in ('00000000-0000-4000-c914-0000000000b1', '00000000-0000-4000-c914-0000000000a3')),
  'brand A: own issued invoices only (no B, no draft)');
select public.t_check((select count(*) from public.brand_invoice('00000000-0000-4000-c914-0000000000b1')) = 0
  and (select count(*) from public.brand_invoice_items('00000000-0000-4000-c914-0000000000b1')) = 0
  and (select count(*) from public.brand_invoice_payments('00000000-0000-4000-c914-0000000000b1')) = 0
  and public.brand_invoice_pdf('00000000-0000-4000-c914-0000000000b1') is null,
  'brand A: brand B invoice unreadable');
select public.t_check((select count(*) from public.brand_invoice('00000000-0000-4000-c914-0000000000a3')) = 0,
  'brand A: draft unreadable');
select public.t_check((select total from public.brand_invoice('00000000-0000-4000-c914-0000000000a1')) = 125000
  and (select count(*) from public.brand_invoice_payments('00000000-0000-4000-c914-0000000000a1')) = 2,
  'brand A: own invoice + active payments');
select public.t_check((select count(*) from public.invoices) = 0 and (select count(*) from public.invoice_items) = 0
  and (select count(*) from public.payments) = 0 and (select count(*) from public.payouts) = 0
  and (select count(*) from public.money_events) = 0,
  'brand A: no direct table reads (payouts, internal notes, log)');
select public.t_check((select count(*) from public.report_metrics_calc) = 0, 'brand A: no internal report costs');
select public.t_check((select count(*) from public.my_payouts_page(null, 100)) = 0, 'brand A: no payouts via RPC');
select public.t_check((select count(*) from storage.objects where bucket_id = 'invoices') = 1,
  'brand A: own invoice PDF only');
select public.t_raises('select * from public.admin_payout_totals()', '42501', 'brand A: payout totals refused');
select public.t_no_write($$insert into public.payments (invoice_id, amount, method) values
  ('00000000-0000-4000-c914-0000000000b1', 1, 'bank')$$, 'brand: cannot record payments');
select public.t_no_write($$update public.invoices set notes = 'x'$$, 'brand: cannot edit invoices');
select public.t_no_write($$insert into public.payouts (creator_id, amount) values
  ('00000000-0000-4000-e914-0000000000c1', 1)$$, 'brand: cannot write payouts');

-- Brand B ---------------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f914-000000000003');
select public.t_check((select count(*) from public.brand_invoices_page(null, null, 100)) = 1
  and (select count(*) from public.brand_invoice('00000000-0000-4000-c914-0000000000a1')) = 0
  and not exists (select 1 from storage.objects where bucket_id = 'invoices'),
  'brand B: nothing of brand A');

-- Creator A -------------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f914-000000000004');
select public.t_check((select count(*) from public.my_payouts_page(null, 100)) = 1
  and (select status from public.my_payouts_page(null, 100)) = 'paid'
  and (select paid_at from public.my_payouts_page(null, 100)) is not null,
  'creator A: own payout, shown as paid with date');
select public.t_check((select paid_total from public.my_payout_totals()) = 60000, 'creator A: totals');
select public.t_check((select count(*) from public.brand_invoices_page(null, null, 100)) = 0
  and (select count(*) from public.brand_invoice('00000000-0000-4000-c914-0000000000a1')) = 0
  and (select count(*) from public.brand_invoice_items('00000000-0000-4000-c914-0000000000a1')) = 0
  and (select count(*) from public.invoices) = 0 and (select count(*) from public.invoice_items) = 0,
  'creator A: no invoices or Mira fee');
select public.t_check((select count(*) from public.payouts) = 0, 'creator A: no direct payout table');
select public.t_no_write($$update public.payouts set status = 'paid', method = 'bank'$$,
  'creator: cannot mark payouts');
select public.t_no_write($$insert into public.payments (invoice_id, amount, method) values
  ('00000000-0000-4000-c914-0000000000a1', 1, 'bank')$$, 'creator: cannot record payments');

-- Creator B: not creator A's payout ---------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f914-000000000005');
select public.t_check((select count(*) from public.my_payouts_page(null, 100)) = 1
  and not exists (select 1 from public.my_payouts_page(null, 100) where amount = 60000),
  'creator B: only own payout');

-- Anon --------------------------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_raises('select * from public.invoices', '42501', 'anon: invoices');
select public.t_raises('select * from public.payments', '42501', 'anon: payments');
select public.t_raises('select * from public.payouts', '42501', 'anon: payouts');
select public.t_raises('select * from public.money_events', '42501', 'anon: log');
select public.t_raises('select * from public.brand_invoices_page()', '42501', 'anon: brand invoices');
select public.t_raises('select * from public.my_payouts_page()', '42501', 'anon: payouts page');
select public.t_check((select count(*) from storage.objects where bucket_id in ('invoices', 'payment-proofs')) = 0,
  'anon: no money files');

select 'all tests passed' as result;
rollback;
