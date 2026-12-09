-- 0017 guide fixes (pgTAP). Same harness as 0016: always rolled back, a failure raises "FAIL: …".
-- DEV:  npx supabase db query --remote --yes -f supabase/tests/0017_guide_fixes.test.sql
--
-- 1. Payouts: one pending payout at brand approval or posting, whichever first, never twice.
-- 2. creator_private exists for every creator; a later insert merges.
-- 3. "Published" needs a post link. 4. Brand "Request changes" goes back to Mira.
-- 5. Approvals badge counts drafts. 6. Niche keys. 7. Manual leads. 8. Identity check.
-- 9. Suspension: a suspended brand member and creator, with their existing session, get nothing
--    from any table, RPC or storage object (own profile row only, for the "suspended" screen).
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
create temp table t_tap (n serial primary key, line text) on commit drop;
create temp table t_anon (tbl text primary key, n bigint) on commit drop;
create temp table t_ids (label text primary key, id uuid) on commit drop;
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
create function public.t_rows(stmt text) returns int language plpgsql as $$
declare n int;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
exception when others then
  return -1;
end;
$$;
-- Rows a query returns; an error (refused) counts as nothing.
create function public.t_count(q text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', q) into n;
  return n;
exception when others then
  return 0;
end;
$$;
-- A scalar RPC gives nothing: null or an error.
create function public.t_nothing(q text) returns boolean language plpgsql as $$
declare v text;
begin
  execute q into v;
  return v is null;
exception when others then
  return true;
end;
$$;
grant execute on function public.t_as(text), public.t_rows(text), public.t_count(text),
  public.t_nothing(text) to anon, authenticated;

-- Data ------------------------------------------------------------------------------------------
-- Users: 1 admin, 2 brand A, 3 brand A second member, 4 creator X.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f917-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p17-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' when n = 4 then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 4) as n;
update public.profiles set role = 'admin', status = 'active' where id = '00000000-0000-4000-f917-000000000001';
update public.profiles set status = 'active', full_name = 'Person ' || right(id::text, 1)
  where id in ('00000000-0000-4000-f917-000000000002', '00000000-0000-4000-f917-000000000003',
               '00000000-0000-4000-f917-000000000004');
insert into auth.sessions (id, user_id) values
  ('00000000-0000-4000-8917-000000000002', '00000000-0000-4000-f917-000000000002'),
  ('00000000-0000-4000-8917-000000000004', '00000000-0000-4000-f917-000000000004');

insert into public.brands (id, name) values ('00000000-0000-4000-d917-00000000000a', 'P17 Brand A');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d917-00000000000a', '00000000-0000-4000-f917-000000000002', 'owner'),
  ('00000000-0000-4000-d917-00000000000a', '00000000-0000-4000-f917-000000000003', 'member');
insert into public.creators (id, user_id, code, city, status, niches) values
  ('00000000-0000-4000-e917-0000000000c1', '00000000-0000-4000-f917-000000000004', 'XX-00', 'Lahore', 'active',
   array['Lawn & pret', 'Skincare']);

-- 2. creator_private: made with the creator; a second insert fills it in.
insert into t_tap (line) select is((select count(*) from public.creator_private
  where creator_id = '00000000-0000-4000-e917-0000000000c1'), 1::bigint, 'private row created with the creator');
insert into public.creator_private (creator_id, legal_name, instagram_handle, phone)
  values ('00000000-0000-4000-e917-0000000000c1', 'Secret Xena', 'xena_lawn', '03001112222');
insert into t_tap (line) select is((select legal_name from public.creator_private
  where creator_id = '00000000-0000-4000-e917-0000000000c1'), 'Secret Xena', 'later insert merges into the row');

-- 21. Projects start hidden.
insert into public.projects (id, brand_id, service_key, title) values
  ('00000000-0000-4000-a917-00000000000b', '00000000-0000-4000-d917-00000000000a', 'influencer', 'P17 hidden');
insert into t_tap (line) select is((select visible_to_brand from public.projects
  where id = '00000000-0000-4000-a917-00000000000b'), false, 'new project is hidden from the brand by default');

insert into public.projects (id, brand_id, service_key, title, visible_to_brand) values
  ('00000000-0000-4000-a917-00000000000a', '00000000-0000-4000-d917-00000000000a', 'influencer', 'P17 Campaign A', true);
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status, visible_to_brand, creator_fee) values
  ('00000000-0000-4000-b917-0000000000a1', '00000000-0000-4000-a917-00000000000a',
   '00000000-0000-4000-e917-0000000000c1', 'contracted', true, 60000);
alter table public.campaign_creators enable trigger guard_campaign_creator;
insert into public.deliverables (id, project_id, campaign_creator_id, kind, title, status) values
  ('00000000-0000-4000-c917-0000000000d1', '00000000-0000-4000-a917-00000000000a',
   '00000000-0000-4000-b917-0000000000a1', 'reel', 'XX-00 · Reel', 'sent_to_brand'),
  ('00000000-0000-4000-c917-0000000000d2', '00000000-0000-4000-a917-00000000000a',
   '00000000-0000-4000-b917-0000000000a1', 'story_set', 'XX-00 · Stories', 'sent_to_brand'),
  ('00000000-0000-4000-c917-0000000000d3', '00000000-0000-4000-a917-00000000000a',
   '00000000-0000-4000-b917-0000000000a1', 'post', 'XX-00 · Post', 'pending');
insert into public.notifications (user_id, type, title) values
  ('00000000-0000-4000-f917-000000000002', 'lead', 'P17 note for brand A'),
  ('00000000-0000-4000-f917-000000000004', 'lead', 'P17 note for creator X');
insert into public.reports (id, project_id, title, period_start, period_end, billed_creator_fees, billed_mira_fee) values
  ('00000000-0000-4000-c917-0000000000a1', '00000000-0000-4000-a917-00000000000a', 'P17 report',
   '2026-11-01', '2026-11-30', 60000, 20000);
insert into storage.objects (bucket_id, name, metadata) values
  ('deliverables', '00000000-0000-4000-a917-00000000000a/00000000-0000-4000-c917-0000000000d1/1-00000000-0000-4000-9917-0000000000f9.jpg',
   '{"mimetype": "image/jpeg", "size": 1000}');
insert into storage.objects (bucket_id, name) values
  ('reports', '00000000-0000-4000-c917-0000000000a1/report-00000000-0000-4000-9917-0000000000a1.pdf'),
  ('creator-samples', '00000000-0000-4000-b917-0000000000a1/00000000-0000-4000-9917-0000000000f1.webp'),
  ('avatars', '00000000-0000-4000-f917-000000000002/p17.webp');
update public.reports set status = 'published',
  pdf_path = '00000000-0000-4000-c917-0000000000a1/report-00000000-0000-4000-9917-0000000000a1.pdf'
  where id = '00000000-0000-4000-c917-0000000000a1';
insert into public.deliverable_files (deliverable_id, version, storage_path, kind, file_name) values
  ('00000000-0000-4000-c917-0000000000d1', 1,
   '00000000-0000-4000-a917-00000000000a/00000000-0000-4000-c917-0000000000d1/1-00000000-0000-4000-9917-0000000000f9.jpg', 'preview_watermarked', 'p17.jpg');

-- 6. Niche keys.
insert into t_tap (line) select is(private.niche_keys(array['Lawn & pret', 'Formal & bridal', 'Skincare', 'Other', 'lawn']),
  array['formal', 'lawn', 'pret', 'skincare'], 'website niches map to creator keys');

-- 3. Published needs the post link.
insert into t_tap (line) select throws_ok($$update public.deliverables set status = 'published'
  where id = '00000000-0000-4000-c917-0000000000d3'$$, 'P0001', null, 'published without a post link is refused');

-- Admin -----------------------------------------------------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f917-000000000001');
insert into t_ids values
  ('threadA', public.admin_open_thread(p_brand => '00000000-0000-4000-d917-00000000000a')),
  ('threadX', public.admin_open_thread(p_creator => '00000000-0000-4000-e917-0000000000c1'));
insert into public.messages (thread_id, body) select id, 'hello' from t_ids;

-- 7. Manual leads.
insert into t_tap (line) select is(public.t_rows($$insert into public.leads (source, name, phone)
  values ('manual', 'P17 manual lead', '+923001234567')$$), 1, 'admin: adds a manual lead');
insert into t_tap (line) select ok(public.t_rows($$insert into public.leads (source, name)
  values ('website_brief', 'P17 fake brief')$$) < 1, 'admin: cannot fake a website lead');

-- 8. Identity check.
insert into t_tap (line) select ok('secret xena' = any(public.admin_identity_hits('00000000-0000-4000-a917-00000000000a',
  array['Reel by Secret Xena'])), 'admin: legal name in brand text is found');
insert into t_tap (line) select ok('xena_lawn' = any(public.admin_identity_hits('00000000-0000-4000-a917-00000000000a',
  array['See @xena_lawn'])), 'admin: handle in brand text is found');
insert into t_tap (line) select is(public.admin_identity_hits('00000000-0000-4000-a917-00000000000a',
  array['XX-00 · Reel', 'Lawn launch']), '{}'::text[], 'admin: codes and plain text pass');

insert into t_tap (line) select throws_ok($$select public.admin_set_account_status('00000000-0000-4000-f917-000000000001', 'suspended')$$,
  '42501', null, 'admin: cannot suspend self');
insert into t_tap (line) select throws_ok($$select public.admin_set_account_status('00000000-0000-4000-f917-000000000002', 'active')$$,
  '22023', null, 'admin: reactivate only a suspended account');

-- The merge on insert is for admin / system only: a creator's insert is still refused by RLS.
select public.t_as('00000000-0000-4000-f917-000000000004');
insert into t_tap (line) select ok(public.t_rows($$insert into public.creator_private (creator_id, legal_name, phone)
  values ('00000000-0000-4000-e917-0000000000c1', 'Hijacked', '03009999999')$$) < 1, 'creator: insert into creator_private refused');
select public.t_as('00000000-0000-4000-f917-000000000002');
insert into t_tap (line) select ok(public.t_rows($$insert into public.creator_private (creator_id, phone)
  values ('00000000-0000-4000-e917-0000000000c1', '03009999999')$$) < 1, 'brand: insert into creator_private refused');
set local role postgres;
insert into t_tap (line) select is((select legal_name || ' ' || phone from public.creator_private
  where creator_id = '00000000-0000-4000-e917-0000000000c1'), 'Secret Xena 03001112222', 'private row unchanged by those inserts');
set local role authenticated;

-- Brand A (active) --------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f917-000000000002');
insert into t_tap (line) select is((select approvals from public.my_badges()), 2, 'brand: approvals badge counts drafts to review');
insert into t_tap (line) select throws_ok($$select public.admin_identity_hits('00000000-0000-4000-a917-00000000000a', array['x'])$$,
  '42501', null, 'brand: identity check refused');
insert into t_tap (line) select throws_ok($$select public.admin_set_account_status('00000000-0000-4000-f917-000000000003', 'suspended')$$,
  '42501', null, 'brand: cannot suspend anyone');
insert into t_tap (line) select ok(public.t_rows($$insert into public.leads (source, name) values ('manual', 'x')$$) < 1,
  'brand: cannot add leads');

-- 4. Request changes → back to Mira.
select public.brand_review_deliverable('00000000-0000-4000-c917-0000000000d2', 'changes_requested', 'Brighter light');
set local role postgres;
insert into t_tap (line) select is((select status from public.deliverables where id = '00000000-0000-4000-c917-0000000000d2'),
  'in_review', 'brand changes: deliverable back with Mira');
insert into t_tap (line) select is((select brand_feedback from public.deliverables where id = '00000000-0000-4000-c917-0000000000d2'),
  'Brighter light', 'brand changes: feedback kept');
insert into t_tap (line) select ok(exists (select 1 from public.notifications where user_id = '00000000-0000-4000-f917-000000000001'
  and type = 'brand_review' and title like '%asked for changes on XX-00 · Stories'), 'brand changes: admin notified');
insert into t_tap (line) select ok(not exists (select 1 from public.notifications where user_id = '00000000-0000-4000-f917-000000000004'
  and type = 'content_reviewed'), 'brand changes: creator not told "changes" yet');

-- 1. Payout at brand approval (creator is only "contracted"), not again when posted.
set local role authenticated;
select public.t_as('00000000-0000-4000-f917-000000000002');
select public.brand_review_deliverable('00000000-0000-4000-c917-0000000000d1', 'approved_brand', null);
set local role postgres;
insert into t_tap (line) select is((select count(*) from public.payouts where campaign_creator_id = '00000000-0000-4000-b917-0000000000a1'),
  1::bigint, 'payout: created when the brand approves');
insert into t_tap (line) select is((select amount from public.payouts where campaign_creator_id = '00000000-0000-4000-b917-0000000000a1'),
  60000::numeric, 'payout: amount = creator fee');
alter table public.campaign_creators disable trigger guard_campaign_creator;
update public.campaign_creators set status = 'posted' where id = '00000000-0000-4000-b917-0000000000a1';
alter table public.campaign_creators enable trigger guard_campaign_creator;
update public.deliverables set status = 'published', published_url = 'https://www.instagram.com/reel/p17'
  where id = '00000000-0000-4000-c917-0000000000d1';
insert into t_tap (line) select is((select count(*) from public.payouts where campaign_creator_id = '00000000-0000-4000-b917-0000000000a1'),
  1::bigint, 'payout: not created twice (posted + published)');
update public.payouts set status = 'cancelled', void_reason = 'test' where campaign_creator_id = '00000000-0000-4000-b917-0000000000a1';
select private.ensure_campaign_payout('00000000-0000-4000-b917-0000000000a1');
insert into t_tap (line) select is((select count(*) from public.payouts where campaign_creator_id = '00000000-0000-4000-b917-0000000000a1'),
  1::bigint, 'payout: a cancelled payout is not recreated automatically');

-- 9. Suspension ----------------------------------------------------------------------------------
-- What anon sees in each table (public catalogs like services): a suspended user gets no more.
set local role anon;
select public.t_as(null);
do $$
declare r record;
begin
  for r in select c.relname from pg_class c
           where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p')
             and has_table_privilege('authenticated', c.oid, 'select') loop
    insert into t_anon values (r.relname, public.t_count(format('select 1 from public.%I', r.relname)));
  end loop;
end;
$$;

-- Before: both see their data (so the "nothing" below is meaningful).
set local role authenticated;
select public.t_as('00000000-0000-4000-f917-000000000002');
insert into t_tap (line) select ok(public.t_count('select 1 from public.projects') > 0
  and public.t_count('select 1 from public.notifications') > 0
  and public.t_count('select 1 from public.brand_reports_page(p_limit => 100)') > 0
  and public.t_count($$select 1 from storage.objects where name like '%917%'$$) > 0,
  'brand A active: sees projects, notifications, reports, files');
select public.t_as('00000000-0000-4000-f917-000000000004');
insert into t_tap (line) select ok(public.t_count('select 1 from public.my_campaigns_page(p_limit => 100)') > 0
  and public.t_count('select 1 from public.notifications') > 0
  and public.t_count('select 1 from public.creator_private') > 0,
  'creator X active: sees campaigns, notifications, private row');

select public.t_as('00000000-0000-4000-f917-000000000001');
select public.admin_set_account_status('00000000-0000-4000-f917-000000000002', 'suspended');
select public.admin_set_account_status('00000000-0000-4000-f917-000000000004', 'suspended');
set local role postgres;
insert into t_tap (line) select is((select count(*) from auth.sessions where user_id in
  ('00000000-0000-4000-f917-000000000002', '00000000-0000-4000-f917-000000000004')), 0::bigint,
  'suspend: sessions ended');

create temp table t_who (label text, uid uuid) on commit drop;
grant all on t_who to authenticated;
insert into t_who values ('suspended brand', '00000000-0000-4000-f917-000000000002'),
                         ('suspended creator', '00000000-0000-4000-f917-000000000004');

set local role authenticated;
do $$
declare
  w record;
  r record;
  n bigint;
  ids jsonb := (select jsonb_object_agg(label, id) from t_ids);
begin
  for w in select * from t_who loop
    perform public.t_as(w.uid::text);

    -- Every table: no more than anon; profiles = own row only.
    for r in select * from t_anon loop
      n := public.t_count(format('select 1 from public.%I', r.tbl));
      if r.tbl = 'profiles' then
        insert into t_tap (line) select is(n, 1::bigint, w.label || ': profiles = own row only');
      else
        insert into t_tap (line) select ok(n <= r.n, w.label || ': nothing in ' || r.tbl);
      end if;
    end loop;

    -- Every no-argument list RPC: no rows.
    for r in select p.proname from pg_proc p
             where p.pronamespace = 'public'::regnamespace and p.proretset and p.prokind = 'f'
               and p.pronargs = p.pronargdefaults and p.proname not like 't\_%'
               and has_function_privilege('authenticated', p.oid, 'execute') loop
      insert into t_tap (line) select is(public.t_count(format('select 1 from public.%I()', r.proname)), 0::bigint,
        w.label || ': nothing from ' || r.proname || '()');
    end loop;

    -- RPCs that take an id of their own data.
    insert into t_tap (line) select is(public.t_count(q), 0::bigint, w.label || ': nothing from ' || q)
    from unnest(array[
      $q$select 1 from public.brand_shortlist('00000000-0000-4000-a917-00000000000a')$q$,
      $q$select 1 from public.brand_shortlist_page(p_project => '00000000-0000-4000-a917-00000000000a')$q$,
      $q$select 1 from public.brand_deliverables('00000000-0000-4000-a917-00000000000a')$q$,
      $q$select 1 from public.brand_deliverables_page(p_project => '00000000-0000-4000-a917-00000000000a')$q$,
      $q$select 1 from public.brand_report('00000000-0000-4000-c917-0000000000a1')$q$,
      $q$select 1 from public.brand_report_metrics('00000000-0000-4000-c917-0000000000a1')$q$,
      $q$select 1 from public.brand_report_files('00000000-0000-4000-c917-0000000000a1')$q$,
      $q$select 1 from public.project_activity_page('00000000-0000-4000-a917-00000000000a')$q$,
      $q$select 1 from public.my_tasks('00000000-0000-4000-b917-0000000000a1')$q$,
      $q$select 1 from public.my_tasks_page('00000000-0000-4000-b917-0000000000a1')$q$,
      $q$select 1 from public.my_campaigns_page(p_cc => '00000000-0000-4000-b917-0000000000a1')$q$,
      format('select 1 from public.thread_messages(%L)', ids->>'threadA'),
      format('select 1 from public.thread_messages(%L)', ids->>'threadX'),
      format('select 1 from public.thread_messages_page(%L)', ids->>'threadA'),
      format('select 1 from public.thread_messages_page(%L)', ids->>'threadX')]) q;
    insert into t_tap (line) select ok(public.t_nothing(q), w.label || ': nothing from ' || q)
    from unnest(array[
      'select public.my_default_thread()',
      'select public.rotate_media_kit_token()',
      $q$select public.brand_report_pdf('00000000-0000-4000-c917-0000000000a1')$q$]) q;

    -- Storage: no fixture file, not even their own avatar.
    insert into t_tap (line) select is(public.t_count($q$select 1 from storage.objects where name like '%917%'$q$),
      0::bigint, w.label || ': no storage objects');

    -- Writes refused.
    insert into t_tap (line) select ok(public.t_rows(q) < 1, w.label || ': refused ' || q)
    from unnest(array[
      format($q$insert into public.messages (thread_id, body) values (%L, 'still here?')$q$, ids->>'threadA'),
      format($q$insert into public.messages (thread_id, body) values (%L, 'still here?')$q$, ids->>'threadX'),
      $q$update public.profiles set full_name = 'changed' where id = (select auth.uid())$q$,
      $q$update public.notifications set read_at = now()$q$,
      $q$insert into storage.objects (bucket_id, name) values ('avatars', (select auth.uid())::text || '/x.webp')$q$,
      $q$select public.brand_review_deliverable('00000000-0000-4000-c917-0000000000d3', 'approved_brand', null)$q$,
      $q$select public.request_service_demo('social_media', 'hi')$q$,
      $q$select public.creator_add_post_link('00000000-0000-4000-c917-0000000000d3', 'https://www.instagram.com/reel/x')$q$,
      $q$select public.creator_submit_draft('00000000-0000-4000-c917-0000000000d3', null, 'https://drive.google.com/file/d/x/view')$q$,
      format('select public.mark_thread_read(%L)', ids->>'threadA')]) q;
  end loop;
end;
$$;

-- Reactivate: access is back.
select public.t_as('00000000-0000-4000-f917-000000000001');
select public.admin_set_account_status('00000000-0000-4000-f917-000000000002', 'active');
select public.t_as('00000000-0000-4000-f917-000000000002');
insert into t_tap (line) select ok(public.t_count('select 1 from public.projects') > 0, 'reactivated brand sees projects again');

-- Remove a member: with no brand left the login is suspended.
select public.t_as('00000000-0000-4000-f917-000000000001');
select public.admin_remove_brand_member('00000000-0000-4000-d917-00000000000a', '00000000-0000-4000-f917-000000000003');
set local role postgres;
insert into t_tap (line) select is((select status::text from public.profiles where id = '00000000-0000-4000-f917-000000000003'),
  'suspended', 'removed member with no brand is suspended');
insert into t_tap (line) select is((select count(*) from public.brand_members where user_id = '00000000-0000-4000-f917-000000000003'),
  0::bigint, 'removed member has no brand');

-- Result ----------------------------------------------------------------------------------------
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
