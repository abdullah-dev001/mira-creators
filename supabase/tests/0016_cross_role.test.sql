-- P16 cross-role security suite (pgTAP). Users: admin, brand A, brand B, creator X (on brand A's
-- campaign), creator Y (on brand B's only), plus anon. Covers P16 §1 and everything added after it:
-- reports, money, messages, notifications, media kit token, storage buckets, list RPC limits.
--
-- CI (fresh DB):  supabase test db   (runs this file with pg_prove)
-- DEV (real data, nothing kept):  npx supabase db query --remote -f supabase/tests/0016_cross_role.test.sql
--   → last result is "all tests passed"; a failure raises "FAIL: <test names>". Always rolled back.
begin;
-- These tests assume visible projects (the default before 0017).
alter table public.projects alter column visible_to_brand set default true;
set local role postgres;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
-- pgTAP keeps its state in temp tables owned by postgres; the test roles must write to them.
-- Each TAP line is also kept in t_tap so a failure can name its tests (db query shows only the
-- last result) and pg_prove still gets every line at the end.
create temp table t_tap (n serial primary key, line text) on commit drop;
do $g$
declare r record;
begin
  for r in select c.oid::regclass as rel, c.relkind from pg_class c
           where c.relnamespace = pg_my_temp_schema() and c.relkind in ('r', 'S') loop
    execute format('grant all on %s %s to anon, authenticated',
      case when r.relkind = 'S' then 'sequence' else 'table' end, r.rel);
  end loop;
end;
$g$;

create function public.t_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
-- Rows a write touched; -1 when it was refused (RLS / privilege / trigger).
create function public.t_rows(stmt text) returns int language plpgsql as $$
declare n int;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
exception when insufficient_privilege or raise_exception or check_violation then
  return -1;
end;
$$;
-- Rows a select returns; 0 when the role may not read at all.
create function public.t_count(q text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', q) into n;
  return n;
exception when insufficient_privilege then
  return 0;
end;
$$;
grant execute on function public.t_as(text), public.t_rows(text), public.t_count(text)
  to anon, authenticated;

-- Static checks ---------------------------------------------------------------------------------
insert into t_tap (line) select is(
  (select string_agg(c.relname, ', ') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity),
  null, 'every public table has RLS enabled');

insert into t_tap (line) select is(
  (select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null, 'every security definer function pins search_path');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and (p.proname like 'brand\_%' or p.proname like 'my\_%' or p.proname like 'list\_%')
     -- brand_team = the brand's own staff; brand_public = the brand's own Instagram; list_threads*
     -- serve admin too (creator_id is null on every brand row, checked with data below).
     and p.proname not in ('brand_team', 'brand_public', 'list_threads', 'list_threads_page')
     and pg_get_function_result(p.oid) ~* '(legal_name|_handle|youtube|phone|email|user_id|creator_id|payout_account|internal|instagram_url|tiktok_url)'),
  null, 'brand/creator RPCs return no identity or internal columns');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname in ('brand_shortlist', 'brand_shortlist_page')
     and pg_get_function_result(p.oid) !~ 'code'),
  null, 'shortlist identifies creators by code only');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname <> 'public_media_kit'
     and has_function_privilege('anon', p.oid, 'execute')
     and (p.proname like 'admin\_%' or p.proname like 'brand\_%' or p.proname like 'my\_%'
          or p.proname like 'creator\_%' or p.proname like 'list\_%' or p.proname like 'thread\_%'
          or p.proname in ('rotate_media_kit_token', 'request_service_demo', 'mark_thread_read',
                           'project_activity_page'))),
  null, 'anon cannot execute any signed-in RPC');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and (p.proname like '%\_page' or p.proname = 'admin_creator_picker')
     -- public wrappers may hand the work to private.<same name>
     and not exists (select 1 from pg_proc q
       where q.proname = p.proname and q.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
         and pg_get_functiondef(q.oid) ~* 'least\(\s*greatest\(\s*coalesce\(\s*p_limit[^)]*\)\s*,\s*1\s*\)\s*,\s*100\s*\)')),
  null, 'every list RPC clamps p_limit to 1..100');

-- Data ------------------------------------------------------------------------------------------
-- Users: 1 admin, 2 brand A, 3 brand B, 4 creator X, 5 creator Y.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f916-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p16-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' when n in (4, 5) then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f916-000000000001';
update public.profiles set status = 'active', full_name = 'Person ' || right(id::text, 1),
  phone = '0300123456' || right(id::text, 1)
  where id in ('00000000-0000-4000-f916-000000000002', '00000000-0000-4000-f916-000000000003',
               '00000000-0000-4000-f916-000000000004', '00000000-0000-4000-f916-000000000005');

insert into public.brands (id, name) values
  ('00000000-0000-4000-d916-00000000000a', 'P16 Brand A'),
  ('00000000-0000-4000-d916-00000000000b', 'P16 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d916-00000000000a', '00000000-0000-4000-f916-000000000002', 'owner'),
  ('00000000-0000-4000-d916-00000000000b', '00000000-0000-4000-f916-000000000003', 'owner');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e916-0000000000c1', '00000000-0000-4000-f916-000000000004', 'XX-00', 'Lahore', 'active'),
  ('00000000-0000-4000-e916-0000000000c2', '00000000-0000-4000-f916-000000000005', 'XX-00', 'Karachi', 'active');
insert into public.creator_private (creator_id, legal_name, instagram_handle, phone, email) values
  ('00000000-0000-4000-e916-0000000000c1', 'Secret X', 'secret_x', '03001112222', 'x@example.invalid'),
  ('00000000-0000-4000-e916-0000000000c2', 'Secret Y', 'secret_y', '03003334444', 'y@example.invalid');
insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a916-00000000000a', '00000000-0000-4000-d916-00000000000a', 'influencer',
   'P16 Campaign A', '{"product": "Lawn"}'),
  ('00000000-0000-4000-a916-00000000000b', '00000000-0000-4000-d916-00000000000b', 'influencer',
   'P16 Campaign B', '{"product": "Pret"}');
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status, visible_to_brand, creator_fee) values
  ('00000000-0000-4000-b916-0000000000a1', '00000000-0000-4000-a916-00000000000a',
   '00000000-0000-4000-e916-0000000000c1', 'contracted', true, 60000),
  ('00000000-0000-4000-b916-0000000000b2', '00000000-0000-4000-a916-00000000000b',
   '00000000-0000-4000-e916-0000000000c2', 'contracted', true, 40000);
alter table public.campaign_creators enable trigger guard_campaign_creator;
insert into public.deliverables (id, project_id, campaign_creator_id, kind, title, status, internal_feedback) values
  ('00000000-0000-4000-c916-0000000000d1', '00000000-0000-4000-a916-00000000000a',
   '00000000-0000-4000-b916-0000000000a1', 'reel', 'Reel X', 'pending', 'internal secret'),
  ('00000000-0000-4000-c916-0000000000d2', '00000000-0000-4000-a916-00000000000b',
   '00000000-0000-4000-b916-0000000000b2', 'reel', 'Reel Y', 'pending', 'internal secret');
insert into public.payouts (id, creator_id, amount, note) values
  ('00000000-0000-4000-9916-0000000000e1', '00000000-0000-4000-e916-0000000000c1', 60000, 'X payout'),
  ('00000000-0000-4000-9916-0000000000e2', '00000000-0000-4000-e916-0000000000c2', 40000, 'Y payout');
insert into public.notifications (user_id, type, title) values
  ('00000000-0000-4000-f916-000000000002', 'lead', 'P16 note for brand A'),
  ('00000000-0000-4000-f916-000000000003', 'lead', 'P16 note for brand B');

-- Reports: A published, A draft, B published.
insert into public.reports (id, project_id, title, period_start, period_end, billed_creator_fees, billed_mira_fee) values
  ('00000000-0000-4000-c916-0000000000a1', '00000000-0000-4000-a916-00000000000a', 'A published',
   '2026-11-01', '2026-11-30', 60000, 20000),
  ('00000000-0000-4000-c916-0000000000a2', '00000000-0000-4000-a916-00000000000a', 'A draft',
   '2026-12-01', '2026-12-31', 60000, 20000),
  ('00000000-0000-4000-c916-0000000000b1', '00000000-0000-4000-a916-00000000000b', 'B published',
   '2026-11-01', '2026-11-30', 40000, 20000);
insert into public.report_metrics (report_id, campaign_creator_id, platform, label, views, reach, internal_cost) values
  ('00000000-0000-4000-c916-0000000000a1', '00000000-0000-4000-b916-0000000000a1', 'instagram',
   'Secret X', 10000, 5000, 30000);

-- Storage: one object per private bucket for each side (A/X and B/Y).
insert into storage.objects (bucket_id, name) values
  ('reports', '00000000-0000-4000-c916-0000000000a1/report-00000000-0000-4000-9916-0000000000a1.pdf'),
  ('reports', '00000000-0000-4000-c916-0000000000b1/report-00000000-0000-4000-9916-0000000000b1.pdf'),
  ('reports', '00000000-0000-4000-c916-0000000000a2/report-00000000-0000-4000-9916-0000000000a2.pdf'),
  ('deliverables', '00000000-0000-4000-a916-00000000000b/00000000-0000-4000-c916-0000000000d2/p16-y.jpg'),
  ('creator-samples', '00000000-0000-4000-b916-0000000000b2/00000000-0000-4000-9916-0000000000f2.webp'),
  ('message-files', '00000000-0000-4000-9916-00000000000b/p16-b.pdf'),
  ('invoices', '00000000-0000-4000-9916-0000000000b0/p16-b.pdf'),
  ('payment-proofs', '00000000-0000-4000-9916-0000000000b0/p16-b.jpg');
update public.reports set status = 'published',
  pdf_path = '00000000-0000-4000-c916-0000000000a1/report-00000000-0000-4000-9916-0000000000a1.pdf'
  where id = '00000000-0000-4000-c916-0000000000a1';
update public.reports set status = 'published',
  pdf_path = '00000000-0000-4000-c916-0000000000b1/report-00000000-0000-4000-9916-0000000000b1.pdf'
  where id = '00000000-0000-4000-c916-0000000000b1';

-- 105 extra brands so the list RPC limit can be proven with real rows.
insert into public.brands (id, name)
select ('00000000-0000-4000-d916-' || lpad(n::text, 12, '0'))::uuid, 'P16 Bulk ' || n
from generate_series(1000, 1104) n;

create temp table t_ids (label text primary key, id uuid) on commit drop;
create temp table t_kit (token text) on commit drop;
grant all on t_ids, t_kit to anon, authenticated;

-- Admin -----------------------------------------------------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f916-000000000001');
insert into t_ids values
  ('threadA', public.admin_open_thread(p_brand => '00000000-0000-4000-d916-00000000000a')),
  ('threadB', public.admin_open_thread(p_brand => '00000000-0000-4000-d916-00000000000b')),
  ('threadX', public.admin_open_thread(p_creator => '00000000-0000-4000-e916-0000000000c1')),
  ('threadY', public.admin_open_thread(p_creator => '00000000-0000-4000-e916-0000000000c2'));
select public.admin_open_thread(p_brand => ('00000000-0000-4000-d916-' || lpad(n::text, 12, '0'))::uuid)
from generate_series(1000, 1104) n;

-- Invoices: one issued per brand.
insert into public.invoices (id, brand_id, project_id) values
  ('00000000-0000-4000-9916-0000000000a0', '00000000-0000-4000-d916-00000000000a', '00000000-0000-4000-a916-00000000000a'),
  ('00000000-0000-4000-9916-0000000000b0', '00000000-0000-4000-d916-00000000000b', '00000000-0000-4000-a916-00000000000b');
insert into public.invoice_items (invoice_id, kind, description, unit_price) values
  ('00000000-0000-4000-9916-0000000000a0', 'creator_fee', 'Creator fees', 60000),
  ('00000000-0000-4000-9916-0000000000b0', 'creator_fee', 'Creator fees', 40000);
select public.admin_issue_invoice('00000000-0000-4000-9916-0000000000a0', current_date, null);
select public.admin_issue_invoice('00000000-0000-4000-9916-0000000000b0', current_date, null);

insert into t_tap (line) select ok((select count(*) from public.list_threads_page(p_limit => 1000)) = 100,
  'admin: list_threads_page caps at 100 rows');
insert into t_tap (line) select ok((select count(*) from public.list_threads_page(p_limit => 0)) = 1,
  'admin: list_threads_page limit 0 → 1 row');
insert into t_tap (line) select ok((select count(*) from public.admin_creator_picker(p_limit => 1000)) <= 100,
  'admin: creator picker caps at 100');
insert into t_tap (line) select ok((select count(*) from public.creator_private
  where creator_id in ('00000000-0000-4000-e916-0000000000c1', '00000000-0000-4000-e916-0000000000c2')) = 2,
  'admin: reads creator_private');
insert into t_tap (line) select lives_ok($$update public.profiles set status = 'suspended'
  where id = '00000000-0000-4000-f916-000000000005'$$, 'admin: can change a status');
insert into t_tap (line) select is((select status::text from public.profiles where id = '00000000-0000-4000-f916-000000000005'),
  'suspended', 'admin: status changed');
update public.profiles set status = 'active' where id = '00000000-0000-4000-f916-000000000005';

-- Brand↔creator threads are impossible (check constraint), even for admin and without RLS.
insert into t_tap (line) select throws_ok($$insert into public.threads (kind, brand_id, creator_id) values ('brand_admin',
  '00000000-0000-4000-d916-00000000000a', '00000000-0000-4000-e916-0000000000c1')$$, '23514', null,
  'admin: brand↔creator thread refused');
set local role postgres;
insert into t_tap (line) select throws_ok($$insert into public.threads (kind, brand_id, creator_id) values ('creator_admin',
  '00000000-0000-4000-d916-00000000000a', '00000000-0000-4000-e916-0000000000c1')$$, '23514', null,
  'no RLS: brand↔creator thread still refused');

-- Masking (pure function) -----------------------------------------------------------------------
insert into t_tap (line) select is(private.mask_contact_text(v), '[hidden by Mira]', 'masked: ' || v)
from unnest(array['0300 123 4567', '+923001234567', 'name@gmail.com', '@noor.lawn',
  'instagram.com/x', 'wa.me/923001234567', 't.me/noor']) v;
insert into t_tap (line) select is(private.mask_contact_text(v), v, 'kept: ' || v)
from unnest(array['PKR 18,000', 'Budget 1,50,000 for 3 reels', 'Deadline 2026-12-09 at 5:30']) v;

-- Brand A ---------------------------------------------------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f916-000000000002');
insert into t_tap (line) select is(public.t_count('select 1 from public.creators'), 0::bigint, 'brand A: no creators rows');
insert into t_tap (line) select is(public.t_count('select 1 from public.creator_private'), 0::bigint, 'brand A: no creator_private');
insert into t_tap (line) select is(public.t_count('select 1 from public.creator_admin'), 0::bigint, 'brand A: no creator_admin');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brands where id <> '00000000-0000-4000-d916-00000000000a'$$),
  0::bigint, 'brand A: no other brands');
insert into t_tap (line) select is(public.t_count($$select 1 from public.projects where brand_id <> '00000000-0000-4000-d916-00000000000a'$$),
  0::bigint, 'brand A: no brand B projects');
insert into t_tap (line) select is(public.t_count('select 1 from public.payouts'), 0::bigint, 'brand A: no payouts');
insert into t_tap (line) select is(public.t_count('select 1 from public.campaign_creators'), 0::bigint, 'brand A: no campaign_creators table');
insert into t_tap (line) select is(public.t_count('select 1 from public.deliverables'), 0::bigint, 'brand A: no deliverables table');
insert into t_tap (line) select is(public.t_count('select 1 from public.leads'), 0::bigint, 'brand A: no leads');
insert into t_tap (line) select is(public.t_count('select 1 from public.creator_applications'), 0::bigint, 'brand A: no applications');
insert into t_tap (line) select is(public.t_count('select 1 from public.activity_log'), 0::bigint, 'brand A: no activity_log');
insert into t_tap (line) select is(public.t_count('select 1 from public.money_events'), 0::bigint, 'brand A: no money_events');
insert into t_tap (line) select is(public.t_count('select 1 from public.message_originals'), 0::bigint, 'brand A: no message originals');
insert into t_tap (line) select is(public.t_count('select 1 from public.media_kits'), 0::bigint, 'brand A: no media kits');
insert into t_tap (line) select is(public.t_count($$select 1 from public.invoices where brand_id <> '00000000-0000-4000-d916-00000000000a'$$),
  0::bigint, 'brand A: no brand B invoices');
insert into t_tap (line) select is(public.t_count($$select 1 from public.reports where id = '00000000-0000-4000-c916-0000000000b1'$$),
  0::bigint, 'brand A: no brand B report row');
insert into t_tap (line) select is(public.t_count($$select 1 from public.profiles where id <> '00000000-0000-4000-f916-000000000002'
  and id::text like '00000000-0000-4000-f916-%'$$), 0::bigint, 'brand A: no other people''s profiles');
insert into t_tap (line) select is(public.t_count($$select 1 from public.threads where brand_id is distinct from
  '00000000-0000-4000-d916-00000000000a'$$), 0::bigint, 'brand A: only own threads');
insert into t_tap (line) select ok(not exists (select 1 from public.list_threads_page(p_limit => 100) t
  where t.creator_id is not null), 'brand A: thread list carries no creator ids');
insert into t_tap (line) select is(public.t_count($$select 1 from public.notifications where user_id <>
  '00000000-0000-4000-f916-000000000002'$$), 0::bigint, 'brand A: only own notifications');

-- Shortlist: codes, never identity.
insert into t_tap (line) select ok((select count(*) from public.brand_shortlist('00000000-0000-4000-a916-00000000000a')) = 1
  and (select code from public.brand_shortlist('00000000-0000-4000-a916-00000000000a')) ~ '^[A-Z]{2}-[0-9]{2,}$',
  'brand A: shortlist shows creator X by code');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_shortlist('00000000-0000-4000-a916-00000000000b')$$),
  0::bigint, 'brand A: brand B shortlist empty');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_shortlist_page(p_project => '00000000-0000-4000-a916-00000000000b')$$),
  0::bigint, 'brand A: brand B shortlist page empty');
insert into t_tap (line) select ok(not exists (select 1 from public.brand_shortlist('00000000-0000-4000-a916-00000000000a') s
  where row_to_json(s)::text ~* '(secret|0300|example\.invalid|f916)'),
  'brand A: shortlist rows carry no name, handle, phone, email or user id');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_deliverables_page(p_project => '00000000-0000-4000-a916-00000000000b')$$),
  0::bigint, 'brand A: no brand B deliverables');
insert into t_tap (line) select is(public.t_count($$select 1 from public.project_activity_page('00000000-0000-4000-a916-00000000000b')$$),
  0::bigint, 'brand A: no brand B activity');

-- Reports + money.
insert into t_tap (line) select ok((select array_agg(title) from public.brand_reports_page(p_limit => 100)) = array['A published'],
  'brand A: only own published report');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_report('00000000-0000-4000-c916-0000000000b1')$$),
  0::bigint, 'brand A: brand B report refused');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_report('00000000-0000-4000-c916-0000000000a2')$$),
  0::bigint, 'brand A: own draft report hidden');
insert into t_tap (line) select ok(not exists (select 1 from public.brand_report_metrics('00000000-0000-4000-c916-0000000000a1') m
  where row_to_json(m)::text ~* '(secret|internal|30000)'), 'brand A: report metrics hide name + internal cost');
insert into t_tap (line) select is(public.t_count('select 1 from public.brand_invoices_page(p_limit => 100)'), 1::bigint,
  'brand A: only own invoice');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_invoice('00000000-0000-4000-9916-0000000000b0')$$),
  0::bigint, 'brand A: brand B invoice refused');
insert into t_tap (line) select is(public.t_count('select 1 from public.my_payouts_page(p_limit => 100)'), 0::bigint, 'brand A: no payouts via RPC');

-- Storage: nothing of brand B / creators; no writes to Mira-only buckets.
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where name like '%9916-0000000000b%'
  or name like '%c916-0000000000b1%' or name like '%a916-00000000000b%' or name like '%b916-0000000000b2%'
  or name like '%9916-00000000000b/%'$$), 0::bigint, 'brand A: no brand B / creator Y files');
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where name like '%c916-0000000000a2%'$$),
  0::bigint, 'brand A: draft report PDF hidden');
insert into t_tap (line) select ok(public.t_rows(format($$insert into storage.objects (bucket_id, name) values (%L, 'p16/x.pdf')$$, b)) < 1,
  'brand A: cannot upload to ' || b)
from unnest(array['invoices', 'reports', 'payment-proofs', 'brand-logos', 'creator-samples', 'deliverables']) b;

-- Writes refused.
insert into t_tap (line) select ok(public.t_rows($$update public.profiles set role = 'admin'
  where id = '00000000-0000-4000-f916-000000000002'$$) < 1, 'brand A: cannot change own role');
insert into t_tap (line) select ok(public.t_rows($$update public.profiles set status = 'active'
  where id = '00000000-0000-4000-f916-000000000003'$$) < 1, 'brand A: cannot change others'' status');
insert into t_tap (line) select is((select role::text from public.profiles where id = '00000000-0000-4000-f916-000000000002'),
  'brand', 'brand A: role still brand');
insert into t_tap (line) select throws_ok($$insert into public.threads (kind, brand_id, creator_id) values ('brand_admin',
  '00000000-0000-4000-d916-00000000000a', '00000000-0000-4000-e916-0000000000c1')$$, null, null,
  'brand A: cannot open a thread with a creator');
insert into t_tap (line) select throws_ok(format($$insert into public.messages (thread_id, body) values (%L, 'hi')$$,
  (select id from t_ids where label = 'threadX')), '42501', null, 'brand A: cannot write to creator X');
insert into t_tap (line) select throws_ok(format($$insert into public.messages (thread_id, body) values (%L, 'hi')$$,
  (select id from t_ids where label = 'threadB')), '42501', null, 'brand A: cannot write to brand B');
insert into t_tap (line) select ok(public.t_rows($$insert into public.notifications (user_id, type, title)
  values ('00000000-0000-4000-f916-000000000002', 'lead', 'x')$$) < 1, 'brand A: cannot create notifications');
insert into t_tap (line) select ok(public.t_rows($$update public.notifications set title = 'x'$$) < 1,
  'brand A: cannot rewrite notification text');
insert into t_tap (line) select ok(public.t_rows($$update public.notifications set read_at = now() where title = 'P16 note for brand A'$$) = 1,
  'brand A: can mark own notification read');
insert into t_tap (line) select ok(public.t_rows($$insert into public.payouts (creator_id, amount) values
  ('00000000-0000-4000-e916-0000000000c1', 1)$$) < 1, 'brand A: cannot write payouts');
insert into t_tap (line) select ok(public.t_rows($$insert into public.payments (invoice_id, amount, method) values
  ('00000000-0000-4000-9916-0000000000a0', 1, 'bank')$$) < 1, 'brand A: cannot record payments');
insert into t_tap (line) select ok(public.t_rows($$update public.reports set title = 'x'$$) < 1, 'brand A: cannot edit reports');
insert into t_tap (line) select throws_ok('select public.admin_today()', '42501', null, 'brand A: admin_today refused');
insert into t_tap (line) select throws_ok($$select public.admin_project_internal('00000000-0000-4000-a916-00000000000a')$$, '42501', null,
  'brand A: Mira fees refused');
insert into t_tap (line) select throws_ok('select * from public.admin_creator_picker()', '42501', null, 'brand A: creator picker refused');

-- Message masking end to end: brand text masked, original kept for admin only.
insert into public.messages (thread_id, body)
  values ((select id from t_ids where label = 'threadA'), 'Call 0300 123 4567 or ceo@brand.pk');
insert into t_tap (line) select is((select body from public.messages where thread_id = (select id from t_ids where label = 'threadA')),
  'Call [hidden by Mira] or [hidden by Mira]', 'brand A: message masked');
insert into t_tap (line) select is(public.t_count('select 1 from public.message_originals'), 0::bigint, 'brand A: original not readable');
insert into t_tap (line) select ok((select count(*) from public.thread_messages_page(p_thread => (select id from t_ids where label = 'threadA'), p_limit => 1000)) <= 100,
  'brand A: thread page capped');

-- Brand B -----------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f916-000000000003');
insert into t_tap (line) select is(public.t_count($$select 1 from public.projects where brand_id = '00000000-0000-4000-d916-00000000000a'$$),
  0::bigint, 'brand B: no brand A projects');
insert into t_tap (line) select is(public.t_count($$select 1 from public.messages where thread_id = (select id from t_ids where label = 'threadA')$$),
  0::bigint, 'brand B: no brand A messages');
insert into t_tap (line) select is(public.t_count($$select 1 from public.brand_shortlist('00000000-0000-4000-a916-00000000000a')$$),
  0::bigint, 'brand B: brand A shortlist empty');
insert into t_tap (line) select ok((select array_agg(title) from public.brand_reports_page(p_limit => 100)) = array['B published'],
  'brand B: only own report');
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where name like '%c916-0000000000a1%'$$),
  0::bigint, 'brand B: no brand A report PDF');

-- Creator X (on brand A's campaign) -------------------------------------------------------------
select public.t_as('00000000-0000-4000-f916-000000000004');
insert into t_tap (line) select ok((select array_agg(cc_id) from public.my_campaigns_page(p_limit => 100))::text
  ~ '00000000-0000-4000-b916-0000000000a1' and (select count(*) from public.my_campaigns_page(p_limit => 100)) = 1,
  'creator X: only own campaign row');
insert into t_tap (line) select ok((select count(*) from public.my_payouts_page(p_limit => 100)) = 1
  and (select amount from public.my_payouts_page(p_limit => 100) limit 1) = 60000,
  'creator X: only own payout');
insert into t_tap (line) select is(public.t_count('select 1 from public.payouts'), 0::bigint, 'creator X: no payouts table');
insert into t_tap (line) select ok((select count(*) from public.brand_public()) = 1
  and (select name from public.brand_public()) = 'P16 Brand A', 'creator X: brand_public = brand A only');
insert into t_tap (line) select is(public.t_count('select 1 from public.invoices'), 0::bigint, 'creator X: no invoices');
insert into t_tap (line) select is(public.t_count('select 1 from public.invoice_items'), 0::bigint, 'creator X: no invoice lines');
insert into t_tap (line) select is(public.t_count('select 1 from public.brand_invoices_page(p_limit => 100)'), 0::bigint, 'creator X: no invoices via RPC');
insert into t_tap (line) select is(public.t_count('select 1 from public.projects'), 0::bigint, 'creator X: no projects table (no fees)');
insert into t_tap (line) select throws_ok($$select public.admin_project_internal('00000000-0000-4000-a916-00000000000a')$$, '42501', null,
  'creator X: agency fee refused');
insert into t_tap (line) select is(public.t_count($$select 1 from public.creators where id <> '00000000-0000-4000-e916-0000000000c1'
  and id::text like '00000000-0000-4000-e916-%'$$), 0::bigint, 'creator X: no other creators');
insert into t_tap (line) select is(public.t_count($$select 1 from public.creator_private where creator_id <> '00000000-0000-4000-e916-0000000000c1'$$),
  0::bigint, 'creator X: no other creator_private');
insert into t_tap (line) select is(public.t_count('select 1 from public.reports'), 0::bigint, 'creator X: no reports');
insert into t_tap (line) select is(public.t_count('select 1 from public.brand_shortlist(''00000000-0000-4000-a916-00000000000a'')'),
  0::bigint, 'creator X: shortlist refused');
insert into t_tap (line) select is(public.t_count($$select 1 from public.threads where creator_id is distinct from
  '00000000-0000-4000-e916-0000000000c1'$$), 0::bigint, 'creator X: only own threads');
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where name like '%b916-0000000000b2%'
  or name like '%a916-00000000000b%' or name like '%c916-%' or name like '%9916-0000000000b0%'$$),
  0::bigint, 'creator X: no other files, reports or invoices');
insert into t_tap (line) select ok(public.t_rows($$update public.profiles set role = 'admin'
  where id = '00000000-0000-4000-f916-000000000004'$$) < 1, 'creator X: cannot change own role');
insert into t_tap (line) select ok(public.t_rows($$update public.campaign_creators set creator_fee = 1$$) < 1,
  'creator X: cannot edit fees');
insert into t_tap (line) select throws_ok($$insert into public.threads (kind, brand_id, creator_id) values ('creator_admin',
  '00000000-0000-4000-d916-00000000000a', '00000000-0000-4000-e916-0000000000c1')$$, null, null,
  'creator X: cannot open a thread with a brand');

-- Media kit token.
insert into public.media_kits (creator_id, enabled, display_name, headline)
  values ('00000000-0000-4000-e916-0000000000c1', true, 'Kit X', 'Lawn reels');
insert into t_tap (line) select lives_ok('select public.rotate_media_kit_token()', 'creator X: can rotate own token');
insert into t_kit select token from public.media_kits;
insert into t_tap (line) select is((select count(*) from t_kit), 1::bigint, 'creator X: reads own kit only');
insert into t_tap (line) select throws_ok($$update public.media_kits set token = repeat('a', 48)$$, '42501', null,
  'creator X: token not client-settable');

-- Creator Y (not on brand A's campaign) ---------------------------------------------------------
select public.t_as('00000000-0000-4000-f916-000000000005');
insert into t_tap (line) select ok(not exists (select 1 from public.my_campaigns_page(p_limit => 100) where cc_id = '00000000-0000-4000-b916-0000000000a1'),
  'creator Y: no brand A campaign');
insert into t_tap (line) select ok(not exists (select 1 from public.brand_public() where name = 'P16 Brand A'), 'creator Y: brand A invisible');
insert into t_tap (line) select is(public.t_count($$select 1 from public.my_tasks_page(p_limit => 100) where title = 'Reel X'$$),
  0::bigint, 'creator Y: no creator X tasks');
insert into t_tap (line) select ok((select count(*) from public.my_payouts_page(p_limit => 100)) = 1, 'creator Y: own payout only');
insert into t_tap (line) select is(public.t_count('select 1 from public.media_kits'), 0::bigint, 'creator Y: no creator X kit');
insert into t_tap (line) select is(public.t_count($$select 1 from public.messages where thread_id in
  (select id from t_ids where label in ('threadA', 'threadX'))$$), 0::bigint, 'creator Y: no other threads');
insert into t_tap (line) select is(public.t_count($$select 1 from public.notifications where user_id <> '00000000-0000-4000-f916-000000000005'$$),
  0::bigint, 'creator Y: no others'' notifications');
insert into t_tap (line) select ok(public.t_rows($$update public.profiles set status = 'active'
  where id = '00000000-0000-4000-f916-000000000004'$$) < 1, 'creator Y: cannot change others');

-- Anon --------------------------------------------------------------------------------------------
set local role anon;
select public.t_as(null);
insert into t_tap (line) select ok((select count(*) from public.services) > 0, 'anon: reads services');
insert into t_tap (line) select is(public.t_count(format('select 1 from public.%I', t)), 0::bigint, 'anon: nothing in ' || t)
from unnest(array['profiles', 'brands', 'brand_members', 'creators', 'creator_private', 'creator_admin',
  'projects', 'campaign_creators', 'deliverables', 'deliverable_files', 'threads', 'messages',
  'notifications', 'invoices', 'invoice_items', 'payments', 'payouts', 'reports', 'report_metrics',
  'report_files', 'media_kits', 'leads', 'creator_applications', 'activity_log', 'money_events']) t;
insert into t_tap (line) select ok(public.t_rows($$insert into public.leads (name) values ('x')$$) < 1, 'anon: cannot insert leads');
insert into t_tap (line) select ok(public.t_rows($$insert into public.creator_applications (full_name) values ('x')$$) < 1,
  'anon: cannot insert creator applications');
insert into t_tap (line) select is(public.t_count('select 1 from storage.objects where name like ''%916%'''), 0::bigint,
  'anon: no private files');
insert into t_tap (line) select is(public.t_count($$select 1 from public.public_media_kit('not-a-token')$$), 0::bigint,
  'anon: bad media kit token → nothing');
insert into t_tap (line) select is(public.t_count(format('select 1 from public.public_media_kit(%L)', (select token from t_kit))),
  1::bigint, 'anon: valid token → the kit');
insert into t_tap (line) select ok(not exists (select 1 from public.public_media_kit((select token from t_kit)) k
  where row_to_json(k)::text ~* '(secret|0300|example\.invalid|f916|e916|XX-|[A-Z]{2}-[0-9]{2})'),
  'anon: kit has no code, handle, phone, email or ids');
insert into t_tap (line) select throws_ok('select public.rotate_media_kit_token()', '42501', null, 'anon: cannot rotate tokens');
insert into t_tap (line) select throws_ok('select * from public.list_threads_page()', '42501', null, 'anon: no list RPCs');

-- Result ----------------------------------------------------------------------------------------
set local role postgres;
do $$
declare failed text;
begin
  select string_agg(line, '; ' order by n) into failed from t_tap where line like 'not ok%';
  if failed is not null then raise exception 'FAIL: %', failed; end if;
end;
$$;
select line from t_tap order by n;
select * from finish();
select 'all tests passed (' || (select count(*) from t_tap) || ' checks)' as result;
rollback;
