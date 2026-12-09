-- Pagination checks (0011): every *_page RPC caps p_limit at 100 (and at least 1), keyset pages
-- do not overlap, and the page RPCs keep brand/creator isolation exactly like the RPCs they page.
-- Run:  npx supabase db query --remote -f supabase/tests/0011_pagination.test.sql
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

create function public.t_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Static: every private *_page function clamps its limit to 1..100 ------------------------------

select public.t_check(count(*) >= 7, 'page functions exist')
from pg_proc where pronamespace = 'private'::regnamespace and proname like '%\_page';
select public.t_check(
  not exists (
    select 1 from pg_proc
    where pronamespace = 'private'::regnamespace and proname like '%\_page'
      and prosrc not like '%least(greatest(coalesce(p_limit, 30), 1), 100)%'),
  'every private *_page function clamps p_limit to 1..100');
-- Brands never get creator identity columns from the shortlist page.
select public.t_check(
  pg_get_function_result('public.brand_shortlist_page(uuid, public.cc_status[], jsonb, int)'::regprocedure)
    !~* '(user_id|creator_id|handle|phone|email|full_name|name text|url)',
  'brand_shortlist_page returns no creator identity columns');

-- Data: 1 admin, 2 brand A member, 3 creator A, 4 creator B, 5 brand B member, 6-8 pending ------

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f911-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p11-test-' || n || '@example.invalid', 'x',
       case when n in (2, 5, 6) then '{"role": "brand"}' when n in (3, 4, 7, 8)
            then '{"role": "creator"}' else '{}' end::jsonb
from generate_series(1, 8) as n;
update public.profiles set role = 'admin', status = 'active', full_name = 'Admin Person'
  where id = '00000000-0000-4000-f911-000000000001';
update public.profiles set status = 'active', full_name = 'Person ' || right(id::text, 1)
  where id::text like '00000000-0000-4000-f911-00000000000_'
    and right(id::text, 1) in ('2', '3', '4', '5');

insert into public.brands (id, name) values
  ('00000000-0000-4000-d911-00000000000a', 'P11 Brand A'),
  ('00000000-0000-4000-d911-00000000000b', 'P11 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d911-00000000000a', '00000000-0000-4000-f911-000000000002', 'owner'),
  ('00000000-0000-4000-d911-00000000000b', '00000000-0000-4000-f911-000000000005', 'owner');

insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e911-0000000000c1', '00000000-0000-4000-f911-000000000003', 'XX-00',
   'Lahore', 'active'),
  ('00000000-0000-4000-e911-0000000000c2', '00000000-0000-4000-f911-000000000004', 'XX-00',
   'Karachi', 'active');
-- 105 more creators for the shortlist cap (one statement each: the code trigger counts rows).
do $$ begin
  for i in 1..105 loop
    insert into public.creators (code, city, status) values ('XX-00', 'Lahore', 'active');
  end loop;
end $$;

insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a911-00000000000a', '00000000-0000-4000-d911-00000000000a', 'influencer',
   'P11 Campaign A', '{"product": "Lawn"}'),
  ('00000000-0000-4000-a911-00000000000b', '00000000-0000-4000-d911-00000000000b', 'influencer',
   'P11 Campaign B', '{"product": "Pret"}');

alter table public.campaign_creators disable trigger guard_campaign_creator;
-- Creator A contracted on A; creator B invited on B; 105 shortlisted (visible) on A.
insert into public.campaign_creators (id, project_id, creator_id, status, visible_to_brand,
                                      invited_at) values
  ('00000000-0000-4000-b911-0000000000a1', '00000000-0000-4000-a911-00000000000a',
   '00000000-0000-4000-e911-0000000000c1', 'contracted', true, now() - interval '2 days'),
  ('00000000-0000-4000-b911-0000000000b2', '00000000-0000-4000-a911-00000000000b',
   '00000000-0000-4000-e911-0000000000c2', 'invited', true, now() - interval '1 day');
insert into public.campaign_creators (project_id, creator_id, status, visible_to_brand)
select '00000000-0000-4000-a911-00000000000a', c.id, 'shortlisted', true
from public.creators c
where c.user_id is null and c.id not in ('00000000-0000-4000-e911-0000000000c1',
                                         '00000000-0000-4000-e911-0000000000c2')
  and c.created_at >= now() - interval '1 minute' and c.city = 'Lahore'
  and not exists (select 1 from public.campaign_creators x where x.creator_id = c.id);
alter table public.campaign_creators enable trigger guard_campaign_creator;

select public.t_check(count(*) >= 105, 'setup: 105 shortlisted on A')
from public.campaign_creators
where project_id = '00000000-0000-4000-a911-00000000000a' and status = 'shortlisted';

-- Deliverables: 3 sent to brand A, 1 task for creator A.
insert into public.deliverables (project_id, kind, title, status) values
  ('00000000-0000-4000-a911-00000000000a', 'reel', 'P11 sent 1', 'sent_to_brand'),
  ('00000000-0000-4000-a911-00000000000a', 'reel', 'P11 sent 2', 'sent_to_brand'),
  ('00000000-0000-4000-a911-00000000000a', 'post', 'P11 approved', 'approved_brand');
insert into public.deliverables (project_id, kind, title, status, campaign_creator_id, due_date)
values ('00000000-0000-4000-a911-00000000000a', 'reel', 'P11 task A', 'pending',
        '00000000-0000-4000-b911-0000000000a1', current_date + 3);

-- Threads: brand A general (120 messages), creator A general (1 message).
insert into public.threads (id, kind, brand_id) values
  ('00000000-0000-4000-c911-00000000000a', 'brand_admin', '00000000-0000-4000-d911-00000000000a');
insert into public.threads (id, kind, creator_id) values
  ('00000000-0000-4000-c911-0000000000c1', 'creator_admin',
   '00000000-0000-4000-e911-0000000000c1');
alter table public.messages disable trigger prepare_message;
insert into public.messages (thread_id, sender_id, body, created_at)
select '00000000-0000-4000-c911-00000000000a', '00000000-0000-4000-f911-000000000002',
       'Message ' || n, now() - interval '1 hour' + n * interval '1 second'
from generate_series(1, 120) as n;
insert into public.messages (thread_id, sender_id, body) values
  ('00000000-0000-4000-c911-0000000000c1', '00000000-0000-4000-f911-000000000003', 'Hi Mira');
alter table public.messages enable trigger prepare_message;

grant all on function public.t_check(boolean, text), public.t_raises(text, text, text),
  public.t_as(text) to anon, authenticated;

-- Admin ---------------------------------------------------------------------------------------------

set local role authenticated;
select public.t_as('00000000-0000-4000-f911-000000000001');

select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a', null, null, 1000)) = 100, 'messages: limit capped at 100');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a', null, null, 0)) = 1, 'messages: limit at least 1');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a')) = 30, 'messages: default page is 30');
select public.t_check((select max(body) = 'Message 99' and min(body) = 'Message 100'
                       from public.thread_messages_page('00000000-0000-4000-c911-00000000000a',
                                                        null, null, 30)
                       where body in ('Message 99', 'Message 100')) is not false
                      and (select bool_and(body <> 'Message 90') from public.thread_messages_page(
                             '00000000-0000-4000-c911-00000000000a', null, null, 30)),
  'messages: latest page holds the newest 30');

-- Keyset: the page before the oldest of the latest page continues without overlap.
create temp table t_page on commit drop as
  select * from public.thread_messages_page('00000000-0000-4000-c911-00000000000a', null, null, 30);
grant all on t_page to authenticated;
select public.t_check((
  select count(*) from public.thread_messages_page(
    '00000000-0000-4000-c911-00000000000a',
    (select jsonb_build_object('at', created_at, 'id', id) from t_page order by created_at, id limit 1),
    null, 30) o
  where o.id in (select id from t_page)) = 0, 'messages: older page does not overlap');
select public.t_check((
  select count(*) from public.thread_messages_page(
    '00000000-0000-4000-c911-00000000000a',
    (select jsonb_build_object('at', created_at, 'id', id) from t_page order by created_at, id limit 1),
    null, 30)) = 30, 'messages: older page is full');
select public.t_check((
  select count(*) from public.thread_messages_page(
    '00000000-0000-4000-c911-00000000000a', null,
    (select jsonb_build_object('at', created_at, 'id', id) from t_page
     order by created_at desc, id desc offset 4 limit 1), 30)) = 4,
  'messages: p_after returns only newer messages');

select public.t_check((select count(*) from public.list_threads_page('all', null, null, null, 1000))
                      <= 100, 'threads: limit capped at 100');
select public.t_check((select count(*) from public.list_threads_page('all', 'P11 Brand A', null, null, 30)
                       where id = '00000000-0000-4000-c911-00000000000a') = 1,
  'threads: admin search finds the brand');
select public.t_check((select count(*) from public.list_threads_page('creator_admin', null, null, null, 100)
                       where kind <> 'creator_admin') = 0, 'threads: kind filter');
select public.t_check((select count(*) from public.admin_pending_accounts_page(null, 1000)) <= 100,
  'pending accounts: limit capped at 100');
select public.t_check((select count(*) from public.admin_pending_accounts_page(null, 1)) = 1,
  'pending accounts: one row with limit 1');

-- Brand A: own data only ----------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f911-000000000002');
select public.t_check((select count(*) from public.brand_shortlist_page(
  '00000000-0000-4000-a911-00000000000a', null, null, 1000)) = 100, 'shortlist: limit capped at 100');
select public.t_check((select count(*) from public.brand_shortlist_page(
  '00000000-0000-4000-a911-00000000000a', null,
  (select jsonb_build_object('code', code, 'id', cc_id) from public.brand_shortlist_page(
     '00000000-0000-4000-a911-00000000000a', null, null, 100) order by code desc, cc_id desc limit 1),
  100)) between 6 and 7, 'shortlist: second page holds the rest');
select public.t_check((select count(*) from public.brand_shortlist_page(
  '00000000-0000-4000-a911-00000000000a', array['contracted']::public.cc_status[], null, 100)) = 1,
  'shortlist: status filter');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a', null, null, 1000)) = 100, 'brand A reads own thread');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-0000000000c1', null, null, 100)) = 0, 'brand A: creator thread hidden');
select public.t_check((select count(*) from public.list_threads_page('all', null, null, null, 100)
                       where id = '00000000-0000-4000-c911-0000000000c1') = 0,
  'brand A: creator thread not listed');
select public.t_check((select bool_and(title = 'Mira team' and brand_id is null and creator_id is null)
                       from public.list_threads_page('all', 'Person', null, null, 100)),
  'brand A: titles stay "Mira team", search ignored, no ids');
select public.t_check((select count(*) from public.list_threads_page('all', null,
                       '00000000-0000-4000-c911-0000000000c1', null, 1)) = 0,
  'brand A: p_thread cannot open a creator thread');
select public.t_check((select count(*) from public.brand_deliverables_page(null, null, null, null, null, 1000))
                      = 3, 'brand A: three deliverables');
select public.t_check((select count(*) from public.brand_deliverables_page(
  null, array['pending']::text[], null, null, null, 100)) = 0,
  'brand A: p_statuses cannot add a hidden status');
select public.t_check((select sum(to_review) = 2 and sum(approved) = 1
                       from public.brand_review_counts()), 'brand A: review counts');
select public.t_check((select count(*) from public.my_campaigns_page(null, null, null, 100)) = 0,
  'brand A: no creator campaigns');
select public.t_check((select count(*) from public.my_tasks_page(null, null, 100)) = 0,
  'brand A: no creator tasks');
select public.t_raises('select * from public.admin_pending_accounts_page(null, 10)', '42501',
  'brand A: pending accounts refused');

-- Brand B: nothing of brand A -------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f911-000000000005');
select public.t_check((select count(*) from public.brand_shortlist_page(
  '00000000-0000-4000-a911-00000000000a', null, null, 100)) = 0, 'brand B: A shortlist hidden');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a', null, null, 100)) = 0, 'brand B: A thread hidden');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a', null,
  '{"at": "2000-01-01T00:00:00Z", "id": "00000000-0000-0000-0000-000000000000"}', 100)) = 0,
  'brand B: A thread hidden when polling');
select public.t_check((select count(*) from public.list_threads_page('all', null,
                       '00000000-0000-4000-c911-00000000000a', null, 1)) = 0,
  'brand B: A thread not listed');
select public.t_check((select count(*) from public.brand_deliverables_page(
  '00000000-0000-4000-a911-00000000000a', null, null, null, null, 100)) = 0,
  'brand B: A deliverables hidden');
select public.t_check((select count(*) from public.brand_review_counts()) = 0,
  'brand B: no review counts of A');

-- Creator A: own campaigns + tasks only ----------------------------------------------------------

select public.t_as('00000000-0000-4000-f911-000000000003');
select public.t_check((select count(*) from public.my_campaigns_page(null, null, null, 1000)) = 1,
  'creator A: one campaign');
select public.t_check((select task_count = 1 and next_draft_due = current_date + 3
                       from public.my_campaigns_page(null, null, null, 10)),
  'creator A: task summary');
select public.t_check((select count(*) from public.my_current_campaign()) = 1,
  'creator A: current campaign');
select public.t_check((select count(*) from public.my_tasks_page(null, null, 1000)) = 1,
  'creator A: one task');
select public.t_check((select count(*) from public.my_campaigns_page(
  null, '00000000-0000-4000-b911-0000000000b2', null, 100)) = 0, 'creator A: B campaign hidden');
select public.t_check((select count(*) from public.brand_shortlist_page(
  '00000000-0000-4000-a911-00000000000a', null, null, 100)) = 0, 'creator A: no shortlist');
select public.t_check((select count(*) from public.brand_deliverables_page(null, null, null, null, null, 100))
                      = 0, 'creator A: no brand deliverables');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-00000000000a', null, null, 100)) = 0, 'creator A: brand thread hidden');
select public.t_check((select count(*) from public.list_threads_page('all', null, null, null, 100)
                       where kind = 'brand_admin') = 0, 'creator A: no brand threads listed');
select public.t_raises('select * from public.admin_pending_accounts_page(null, 10)', '42501',
  'creator A: pending accounts refused');

-- Creator B: nothing of creator A ------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f911-000000000004');
select public.t_check((select count(*) from public.my_campaigns_page(null, null, null, 100)) = 1
                      and (select invited from public.my_campaign_totals()) = 1,
  'creator B: own invite only');
select public.t_check((select count(*) from public.my_tasks_page(
  '00000000-0000-4000-b911-0000000000a1', null, 100)) = 0, 'creator B: A tasks hidden');
select public.t_check((select count(*) from public.my_campaigns_page(
  null, '00000000-0000-4000-b911-0000000000a1', null, 100)) = 0, 'creator B: A campaign hidden');
select public.t_check((select count(*) from public.thread_messages_page(
  '00000000-0000-4000-c911-0000000000c1', null, null, 100)) = 0, 'creator B: A thread hidden');

-- Anon gets nothing --------------------------------------------------------------------------------

set local role anon;
select public.t_as(null);
select public.t_raises('select * from public.list_threads_page()', '42501', 'anon: threads page');
select public.t_raises($$select * from public.thread_messages_page('00000000-0000-4000-c911-00000000000a')$$,
  '42501', 'anon: messages page');
select public.t_raises('select * from public.my_campaigns_page()', '42501', 'anon: campaigns page');
select public.t_raises('select * from public.my_current_campaign()', '42501', 'anon: current');
select public.t_raises('select * from public.my_campaign_totals()', '42501', 'anon: totals');
select public.t_raises('select * from public.my_tasks_page()', '42501', 'anon: tasks page');
select public.t_raises($$select * from public.brand_shortlist_page('00000000-0000-4000-a911-00000000000a')$$,
  '42501', 'anon: shortlist page');
select public.t_raises('select * from public.brand_deliverables_page()', '42501', 'anon: deliverables');
select public.t_raises('select * from public.brand_review_counts()', '42501', 'anon: review counts');
select public.t_raises('select * from public.admin_pending_accounts_page()', '42501', 'anon: pending');

select 'all tests passed' as result;
rollback;
