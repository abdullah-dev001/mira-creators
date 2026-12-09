-- Reports checks (0013): brand A cannot read brand B's reports/metrics/files; brands never see
-- unpublished reports; non-admins cannot write; anon gets nothing; brand RPCs return no internal
-- cost fields and their cost metrics come from billed amounts only; published reports are frozen.
-- Run:  npx supabase db query --remote -f supabase/tests/0013_reports.test.sql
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

-- Runs stmt and expects it to change nothing (RLS filters silently) or to be refused.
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

-- Static: brand RPC results carry no internal or identity columns ----------------------------------
select public.t_check(
  pg_get_function_result(p.oid) !~* '(internal_cost|internal_cpv|internal_roas|notes|spend|payout|agency_fee|creator_id|campaign_creator_id|deliverable_id|user_id|handle|legal_name|phone|email|storage_path text, caption text, sort)',
  'no internal/identity columns in ' || p.proname)
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('brand_report', 'brand_report_metrics', 'brand_reports_page');
select public.t_check(count(*) = 3, 'brand report RPCs exist')
from pg_proc where pronamespace = 'public'::regnamespace
  and proname in ('brand_report', 'brand_report_metrics', 'brand_reports_page');

-- Data: 1 admin, 2 brand A member, 3 brand B member, 4 creator --------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f913-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p13-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' when n = 4 then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 4) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f913-000000000001';
update public.profiles set status = 'active'
  where id in ('00000000-0000-4000-f913-000000000002', '00000000-0000-4000-f913-000000000003',
               '00000000-0000-4000-f913-000000000004');

insert into public.brands (id, name) values
  ('00000000-0000-4000-d913-00000000000a', 'P13 Brand A'),
  ('00000000-0000-4000-d913-00000000000b', 'P13 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d913-00000000000a', '00000000-0000-4000-f913-000000000002', 'owner'),
  ('00000000-0000-4000-d913-00000000000b', '00000000-0000-4000-f913-000000000003', 'owner');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e913-0000000000c1', '00000000-0000-4000-f913-000000000004', 'XX-00',
   'Lahore', 'active');
insert into public.creator_private (creator_id, legal_name, instagram_handle) values
  ('00000000-0000-4000-e913-0000000000c1', 'Secret Legal Name', 'secret_handle');
insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a913-00000000000a', '00000000-0000-4000-d913-00000000000a', 'influencer',
   'P13 Campaign A', '{"product": "Lawn"}'),
  ('00000000-0000-4000-a913-00000000000b', '00000000-0000-4000-d913-00000000000b', 'influencer',
   'P13 Campaign B', '{"product": "Pret"}');
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status, visible_to_brand,
                                      creator_fee, notes_internal) values
  ('00000000-0000-4000-b913-0000000000a1', '00000000-0000-4000-a913-00000000000a',
   '00000000-0000-4000-e913-0000000000c1', 'contracted', true, 50000, 'pays 30000 really');
alter table public.campaign_creators enable trigger guard_campaign_creator;

-- Reports: A1 published, A2 draft, B1 published.
insert into public.reports (id, project_id, title, period_start, period_end, billed_creator_fees,
                            billed_mira_fee) values
  ('00000000-0000-4000-c913-0000000000a1', '00000000-0000-4000-a913-00000000000a', 'A published',
   '2026-11-01', '2026-11-30', 50000, 20000),
  ('00000000-0000-4000-c913-0000000000a2', '00000000-0000-4000-a913-00000000000a', 'A draft',
   '2026-12-01', '2026-12-31', 50000, 20000),
  ('00000000-0000-4000-c913-0000000000b1', '00000000-0000-4000-a913-00000000000b', 'B published',
   '2026-11-01', '2026-11-30', 10000, 5000);
insert into public.report_metrics (report_id, campaign_creator_id, platform, label, views, reach,
                                   likes, comments, shares, saves, promo_revenue, internal_cost,
                                   notes) values
  ('00000000-0000-4000-c913-0000000000a1', '00000000-0000-4000-b913-0000000000a1', 'instagram',
   'Secret Legal Name', 10000, 5000, 400, 50, 25, 25, 140000, 30000, 'internal note'),
  ('00000000-0000-4000-c913-0000000000a2', '00000000-0000-4000-b913-0000000000a1', 'instagram',
   null, 1, 1, 0, 0, 0, 0, 0, 0, null);
insert into public.report_metrics (report_id, label, views, reach) values
  ('00000000-0000-4000-c913-0000000000b1', 'B post', 999, 999);
insert into public.report_files (report_id, storage_path) values
  ('00000000-0000-4000-c913-0000000000a1',
   '00000000-0000-4000-c913-0000000000a1/shot-00000000-0000-4000-9913-000000000001.jpg'),
  ('00000000-0000-4000-c913-0000000000b1',
   '00000000-0000-4000-c913-0000000000b1/shot-00000000-0000-4000-9913-000000000002.jpg');
insert into storage.objects (bucket_id, name) values
  ('reports', '00000000-0000-4000-c913-0000000000a1/report-00000000-0000-4000-9913-0000000000a1.pdf'),
  ('reports', '00000000-0000-4000-c913-0000000000b1/report-00000000-0000-4000-9913-0000000000b1.pdf'),
  ('reports', '00000000-0000-4000-c913-0000000000a2/report-00000000-0000-4000-9913-0000000000a2.pdf'),
  ('reports', '00000000-0000-4000-c913-0000000000a1/shot-00000000-0000-4000-9913-000000000001.jpg'),
  ('reports', '00000000-0000-4000-c913-0000000000b1/shot-00000000-0000-4000-9913-000000000002.jpg');

-- Publishing without a PDF is refused; with one it stamps published_at.
select public.t_raises($$update public.reports set status = 'published'
  where id = '00000000-0000-4000-c913-0000000000a1'$$, 'P0001', 'publish needs a PDF');
update public.reports set status = 'published',
  pdf_path = '00000000-0000-4000-c913-0000000000a1/report-00000000-0000-4000-9913-0000000000a1.pdf'
  where id = '00000000-0000-4000-c913-0000000000a1';
update public.reports set status = 'published',
  pdf_path = '00000000-0000-4000-c913-0000000000b1/report-00000000-0000-4000-9913-0000000000b1.pdf'
  where id = '00000000-0000-4000-c913-0000000000b1';
update public.reports
  set pdf_path = '00000000-0000-4000-c913-0000000000a2/report-00000000-0000-4000-9913-0000000000a2.pdf'
  where id = '00000000-0000-4000-c913-0000000000a2';
select public.t_check(published_at is not null, 'publish stamps published_at')
from public.reports where id = '00000000-0000-4000-c913-0000000000a1';

set local role authenticated;

-- Admin ---------------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f913-000000000001');
select public.t_check((select count(*) from public.report_metrics_calc
                       where report_id = '00000000-0000-4000-c913-0000000000a1'
                         and billed_cpv = 5 and internal_cpv = 3) = 1,
  'admin view: billed (50000/10000) and internal (30000/10000) CPV side by side');
select public.t_raises($$update public.report_metrics set views = 1
  where report_id = '00000000-0000-4000-c913-0000000000a1'$$, 'P0001', 'published report is frozen');
select public.t_raises($$update public.reports set title = 'x'
  where id = '00000000-0000-4000-c913-0000000000a1'$$, 'P0001', 'published header is frozen');
select public.t_check((select count(*) from public.brand_report('00000000-0000-4000-c913-0000000000a2')) = 1,
  'admin can preview a draft through the brand RPC');

-- Brand A: own published report only, billed-only cost metrics ---------------------------------------
select public.t_as('00000000-0000-4000-f913-000000000002');
select public.t_check((select count(*) from public.reports) = 1, 'brand A: one report via RLS');
select public.t_check((select count(*) from public.reports
                       where id = '00000000-0000-4000-c913-0000000000a2') = 0,
  'brand A: draft hidden (RLS)');
select public.t_check((select count(*) from public.brand_reports_page(null, null, 100)) = 1
                      and (select id from public.brand_reports_page(null, null, 100))
                          = '00000000-0000-4000-c913-0000000000a1',
  'brand A: list has only the published own report');
select public.t_check((select count(*) from public.brand_report('00000000-0000-4000-c913-0000000000a2')) = 0
                      and (select count(*) from public.brand_report_metrics('00000000-0000-4000-c913-0000000000a2')) = 0
                      and (select count(*) from public.brand_report_files('00000000-0000-4000-c913-0000000000a2')) = 0
                      and public.brand_report_pdf('00000000-0000-4000-c913-0000000000a2') is null,
  'brand A: unpublished report unreadable via RPCs');
select public.t_check((select count(*) from public.brand_report('00000000-0000-4000-c913-0000000000b1')) = 0
                      and (select count(*) from public.brand_report_metrics('00000000-0000-4000-c913-0000000000b1')) = 0
                      and (select count(*) from public.brand_report_files('00000000-0000-4000-c913-0000000000b1')) = 0
                      and public.brand_report_pdf('00000000-0000-4000-c913-0000000000b1') is null,
  'brand A: brand B report unreadable via RPCs');
select public.t_check((select count(*) from public.report_metrics) = 0
                      and (select count(*) from public.report_files) = 0
                      and (select count(*) from public.report_metrics_calc) = 0,
  'brand A: no direct read of metrics/files/view');
select public.t_check((select count(*) from storage.objects where bucket_id = 'reports') = 2,
  'brand A: storage shows only own published PDF + screenshot');
select public.t_check(not exists (select 1 from storage.objects where bucket_id = 'reports'
                                  and name like '00000000-0000-4000-c913-0000000000b1/%'),
  'brand A: brand B files hidden');
-- Billed-only metrics: CPV = 50000/10000 = 5 (not 30000 internal); ROAS = 140000/50000 = 2.8.
select public.t_check(label = 'XX-00' or label ~ '^[A-Z]{2}-[0-9]{2,}$', 'brand A: label is the creator code')
from public.brand_report_metrics('00000000-0000-4000-c913-0000000000a1');
select public.t_check(cpv = 5 and roas = 2.8 and creator_fee = 50000 and engagement_rate = 10,
  'brand A: row cost metrics from the billed creator fee')
from public.brand_report_metrics('00000000-0000-4000-c913-0000000000a1');
select public.t_check(billed_total = 70000 and cpv = 7 and cost_per_creator = 70000 and roas = 2,
  'brand A: totals from billed creator fees + Mira fee')
from public.brand_report('00000000-0000-4000-c913-0000000000a1');
select public.t_check(
  (select to_jsonb(m)::text from public.brand_report_metrics('00000000-0000-4000-c913-0000000000a1') m)
    !~* '(secret|internal|30000|pays)',
  'brand A: metrics rows carry no internal values, names or handles');
select public.t_check(
  (select to_jsonb(r)::text from public.brand_report('00000000-0000-4000-c913-0000000000a1') r)
    !~* '(internal|30000|pays)',
  'brand A: report row carries no internal values');
-- Writes refused.
select public.t_no_write($$insert into public.reports (project_id, title, period_start, period_end)
  values ('00000000-0000-4000-a913-00000000000a', 'x', '2026-01-01', '2026-01-02')$$, 'brand: insert report');
select public.t_no_write($$update public.reports set title = 'x'$$, 'brand: update report');
select public.t_no_write($$insert into public.report_metrics (report_id, label)
  values ('00000000-0000-4000-c913-0000000000a2', 'x')$$, 'brand: insert metrics');
select public.t_no_write($$update public.report_metrics set views = 1$$, 'brand: update metrics');
select public.t_no_write($$delete from public.report_metrics$$, 'brand: delete metrics');
select public.t_no_write($$insert into public.report_files (report_id, storage_path) values
  ('00000000-0000-4000-c913-0000000000a2',
   '00000000-0000-4000-c913-0000000000a2/shot-00000000-0000-4000-9913-000000000009.jpg')$$,
  'brand: insert file');
select public.t_no_write($$insert into storage.objects (bucket_id, name) values ('reports',
  '00000000-0000-4000-c913-0000000000a2/shot-00000000-0000-4000-9913-000000000008.jpg')$$,
  'brand: upload to reports bucket');

-- Brand B: nothing of brand A ---------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f913-000000000003');
select public.t_check((select count(*) from public.reports
                       where project_id = '00000000-0000-4000-a913-00000000000a') = 0
                      and (select count(*) from public.brand_report('00000000-0000-4000-c913-0000000000a1')) = 0
                      and (select count(*) from public.brand_report_metrics('00000000-0000-4000-c913-0000000000a1')) = 0
                      and public.brand_report_pdf('00000000-0000-4000-c913-0000000000a1') is null
                      and not exists (select 1 from storage.objects where bucket_id = 'reports'
                                      and name like '00000000-0000-4000-c913-0000000000a1/%'),
  'brand B: brand A report, metrics and files hidden');

-- Creator: nothing ----------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f913-000000000004');
select public.t_check((select count(*) from public.reports) = 0
                      and (select count(*) from public.report_metrics) = 0
                      and (select count(*) from public.brand_reports_page(null, null, 100)) = 0
                      and (select count(*) from public.brand_report('00000000-0000-4000-c913-0000000000a1')) = 0
                      and (select count(*) from storage.objects where bucket_id = 'reports') = 0,
  'creator: no reports');
select public.t_no_write($$update public.report_metrics set views = 1$$, 'creator: update metrics');
select public.t_no_write($$insert into public.reports (project_id, title, period_start, period_end)
  values ('00000000-0000-4000-a913-00000000000a', 'x', '2026-01-01', '2026-01-02')$$,
  'creator: insert report');

-- Anon: nothing -------------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_raises('select * from public.reports', '42501', 'anon: reports');
select public.t_raises('select * from public.report_metrics', '42501', 'anon: metrics');
select public.t_raises('select * from public.report_files', '42501', 'anon: files');
select public.t_raises('select * from public.report_metrics_calc', '42501', 'anon: view');
select public.t_raises($$select * from public.brand_report('00000000-0000-4000-c913-0000000000a1')$$,
  '42501', 'anon: brand_report');
select public.t_raises('select * from public.brand_reports_page()', '42501', 'anon: reports page');
select public.t_check((select count(*) from storage.objects where bucket_id = 'reports') = 0,
  'anon: no report objects');

select 'all tests passed' as result;
rollback;
