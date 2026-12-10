-- 0018 announcements (pgTAP). Same harness as 0016/0017: always rolled back, a failure raises "FAIL: …".
-- DEV:  npx supabase db query --remote --yes -f supabase/tests/0018_announcements.test.sql
--
-- Users: 1 admin, 2 brand A, 3 brand B, 4 creator A (city p18city, niche p18lawn),
--        5 creator B (city p18other, niche p18skin), 6 creator C (p18city, suspended).
-- Posts: P1 everyone, P2 brands, P3 creators in p18city, P4 creators with niche p18skin,
--        P5 draft, P6 expired, P7 unpublished.
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
select * from no_plan();
create temp table t_tap (n serial primary key, line text) on commit drop;
grant all on t_tap to anon, authenticated;
grant all on sequence t_tap_n_seq to anon, authenticated;

create function public.t_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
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
-- SQLSTATE of a statement, or 'ok'.
create function public.t_state(q text) returns text language plpgsql as $$
begin
  execute q;
  return 'ok';
exception when others then
  return sqlstate;
end;
$$;
grant execute on function public.t_as(text), public.t_count(text), public.t_state(text)
  to anon, authenticated;

-- Static checks ---------------------------------------------------------------------------------
create temp table t_tables (tbl text primary key) on commit drop;
grant all on t_tables to anon, authenticated;
insert into t_tables values ('announcements'), ('announcement_audience'), ('announcement_threads'),
  ('announcement_replies'), ('announcement_reply_originals'), ('announcement_seen');

insert into t_tap (line) select is(
  (select string_agg(t.tbl, ', ') from t_tables t
   join pg_class c on c.relname = t.tbl and c.relnamespace = 'public'::regnamespace
   where not c.relrowsecurity),
  null, 'every announcement table has RLS enabled');

insert into t_tap (line) select is(
  (select string_agg(t.tbl || ':' || r.r || ':' || p.p, ', ') from t_tables t
   cross join (values ('anon'), ('authenticated')) r(r)
   cross join (values ('select'), ('insert'), ('update'), ('delete'), ('truncate'), ('references'),
                      ('trigger')) p(p)
   where has_table_privilege(r.r, 'public.' || t.tbl, p.p)),
  null, 'no table privilege at all for anon or authenticated on announcement tables');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname like 'announcement\_%'
     and pg_get_function_result(p.oid) ~* '(author|participant|user_id|created_by|label|original|_name|email|phone|handle|code)'),
  null, 'user announcement RPCs return no author, participant, user or identity columns');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and (p.proname like 'announcement\_%' or p.proname like 'admin\_announcement%')
     and has_function_privilege('anon', p.oid, 'execute')),
  null, 'anon cannot execute any announcement RPC');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'private'::regnamespace
     and p.proname in ('announcement_targets', 'announcement_audience_ids', 'announcement_person_label',
                       'announcement_notify', 'check_reply_rate')
     and has_function_privilege('authenticated', p.oid, 'execute')),
  null, 'internal helpers (other users'' audience, labels, notify) are not callable by users');

insert into t_tap (line) select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'private'::regnamespace and p.proname like '%announcement%' and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c = 'search_path=""')),
  null, 'announcement definer functions pin search_path to empty');

-- Data ------------------------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f918-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p18-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' when n in (4, 5, 6) then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 6) as n;
update public.profiles set role = 'admin', status = 'active' where id = '00000000-0000-4000-f918-000000000001';
update public.profiles set status = 'active', full_name = 'P18 Person ' || right(id::text, 1)
  where id::text like '00000000-0000-4000-f918-00000000000%' and id <> '00000000-0000-4000-f918-000000000001';
insert into public.brands (id, name) values
  ('00000000-0000-4000-d918-00000000000a', 'P18 Brand A'),
  ('00000000-0000-4000-d918-00000000000b', 'P18 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d918-00000000000a', '00000000-0000-4000-f918-000000000002', 'owner'),
  ('00000000-0000-4000-d918-00000000000b', '00000000-0000-4000-f918-000000000003', 'owner');
insert into public.creators (id, user_id, code, city, status, niches) values
  ('00000000-0000-4000-e918-0000000000c4', '00000000-0000-4000-f918-000000000004', 'QA-81', 'P18city', 'active', array['P18lawn']),
  ('00000000-0000-4000-e918-0000000000c5', '00000000-0000-4000-f918-000000000005', 'QA-82', 'P18other', 'active', array['P18skin']),
  ('00000000-0000-4000-e918-0000000000c6', '00000000-0000-4000-f918-000000000006', 'QA-83', 'P18city', 'active', array['P18lawn']);
insert into storage.objects (bucket_id, name, metadata) values
  ('announcement-images', '00000000-0000-4000-a918-000000000001/00000000-0000-4000-9918-000000000001.webp',
   '{"mimetype": "image/webp", "size": 1000}'),
  ('announcement-images', '00000000-0000-4000-a918-000000000002/00000000-0000-4000-9918-000000000002.webp',
   '{"mimetype": "image/webp", "size": 1000}');

-- Admin writes posts ----------------------------------------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f918-000000000001');
select public.admin_set_account_status('00000000-0000-4000-f918-000000000006', 'suspended');

select public.admin_announcement_save('00000000-0000-4000-a918-000000000001', 'P18 hello everyone',
  'https://miracreators.online', '00000000-0000-4000-a918-000000000001/00000000-0000-4000-9918-000000000001.webp',
  true, null, 'everyone', '{}', '{}', false);
select public.admin_announcement_save('00000000-0000-4000-a918-000000000002', 'P18 brands only',
  null, '00000000-0000-4000-a918-000000000002/00000000-0000-4000-9918-000000000002.webp',
  false, null, 'brands', '{}', '{}', false);
select public.admin_announcement_save('00000000-0000-4000-a918-000000000003', 'P18 city post',
  p_audience => 'creators', p_cities => array[' P18City ']);
select public.admin_announcement_save('00000000-0000-4000-a918-000000000004', 'P18 niche post',
  p_audience => 'creators', p_niches => array['p18skin']);
select public.admin_announcement_save('00000000-0000-4000-a918-000000000005', 'P18 draft post');
select public.admin_announcement_save('00000000-0000-4000-a918-000000000006', 'P18 expiring post');
select public.admin_announcement_save('00000000-0000-4000-a918-000000000007', 'P18 unpublished post');
select public.admin_announcement_set_status(('00000000-0000-4000-a918-00000000000' || n)::uuid, 'published')
from generate_series(1, 4) n;
select public.admin_announcement_set_status('00000000-0000-4000-a918-000000000006', 'published');
select public.admin_announcement_set_status('00000000-0000-4000-a918-000000000007', 'published');
select public.admin_announcement_set_status('00000000-0000-4000-a918-000000000007', 'unpublished');

insert into t_tap (line) select is(public.t_state($$select public.admin_announcement_save('00000000-0000-4000-a918-000000000008',
  'x', p_image_path => '00000000-0000-4000-a918-000000000001/00000000-0000-4000-9918-000000000001.webp')$$),
  '22023', 'admin: image must belong to the post''s own folder');
insert into t_tap (line) select is(public.t_state($$select public.admin_announcement_save('00000000-0000-4000-a918-000000000008',
  'x', p_link_url => 'javascript:alert(1)')$$), '23514', 'admin: only https links');

set local role postgres;
update public.announcements set expires_at = now() - interval '1 minute'
  where id = '00000000-0000-4000-a918-000000000006';

insert into t_tap (line) select is((select count(*) from public.notifications
  where type = 'announcement' and link like '%00000000-0000-4000-a918-000000000001'
    and user_id in ('00000000-0000-4000-f918-000000000002', '00000000-0000-4000-f918-000000000003',
                    '00000000-0000-4000-f918-000000000004', '00000000-0000-4000-f918-000000000005')),
  4::bigint, 'publish P1: both brands and both active creators notified');
insert into t_tap (line) select is((select count(*) from public.notifications
  where link like '%announcements/00000000-0000-4000-a918-00000000000%'
    and user_id = '00000000-0000-4000-f918-000000000006'), 0::bigint, 'suspended creator gets no notification');
insert into t_tap (line) select is((select string_agg(right(user_id::text, 1), ',' order by user_id) from public.notifications
  where link like '%00000000-0000-4000-a918-000000000002' and user_id::text like '%f918%'), '2,3', 'brands-only post: only brand users notified');
insert into t_tap (line) select is((select string_agg(right(user_id::text, 1), ',' order by user_id) from public.notifications
  where link like '%00000000-0000-4000-a918-000000000003' and user_id::text like '%f918%'), '4', 'city post: only the matching creator notified');
insert into t_tap (line) select is((select link from public.notifications
  where link like '%00000000-0000-4000-a918-000000000001' and user_id = '00000000-0000-4000-f918-000000000002'),
  '/app/brand/announcements/00000000-0000-4000-a918-000000000001', 'brand gets the brand link');
insert into t_tap (line) select is((select count(*) from public.notifications
  where link like '%00000000-0000-4000-a918-000000000005'), 0::bigint, 'a draft notifies nobody');

-- Direct table access: permission denied for every role ----------------------------------------
create temp table t_who (label text, uid uuid) on commit drop;
grant all on t_who to anon, authenticated;
insert into t_who values ('admin', '00000000-0000-4000-f918-000000000001'),
  ('brand A', '00000000-0000-4000-f918-000000000002'), ('creator A', '00000000-0000-4000-f918-000000000004'),
  ('suspended creator', '00000000-0000-4000-f918-000000000006');

set local role authenticated;
do $$
declare w record; t record;
begin
  for w in select * from t_who loop
    perform public.t_as(w.uid::text);
    for t in select * from t_tables loop
      insert into t_tap (line) select is(public.t_state(format('select * from public.%I', t.tbl)), '42501',
        w.label || ': direct select on ' || t.tbl || ' is denied');
    end loop;
  end loop;
end;
$$;
select public.t_as('00000000-0000-4000-f918-000000000004');
insert into t_tap (line) select is(public.t_state($$insert into public.announcement_replies (announcement_id, participant_id, author_id, body)
  values ('00000000-0000-4000-a918-000000000001', '00000000-0000-4000-f918-000000000005', '00000000-0000-4000-f918-000000000005', 'x')$$),
  '42501', 'creator A: direct reply insert with B''s ids is denied');
insert into t_tap (line) select is(public.t_state($$insert into public.announcement_replies (announcement_id, participant_id, author_id, body)
  values ('00000000-0000-4000-a918-000000000001', '00000000-0000-4000-f918-000000000004', '00000000-0000-4000-f918-000000000004', 'x')$$),
  '42501', 'creator A: direct reply insert even with own ids is denied (RPC only)');
insert into t_tap (line) select is(public.t_state($$insert into public.announcements (body) values ('x')$$),
  '42501', 'creator A: cannot create posts');
insert into t_tap (line) select is(public.t_state($$update public.announcement_seen set seen_at = now()$$),
  '42501', 'creator A: cannot update seen rows');

set local role anon;
select public.t_as(null);
do $$
declare t record;
begin
  for t in select * from t_tables loop
    insert into t_tap (line) select is(public.t_state(format('select * from public.%I', t.tbl)), '42501',
      'anon: direct select on ' || t.tbl || ' is denied');
  end loop;
end;
$$;
insert into t_tap (line) select is(public.t_count('select 1 from public.announcement_feed_page()'), 0::bigint, 'anon: no feed');
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where bucket_id = 'announcement-images'$$),
  0::bigint, 'anon: no announcement images');

-- Audience ------------------------------------------------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f918-000000000004');
insert into t_tap (line) select is((select string_agg(right(id::text, 1), ',' order by right(id::text, 1))
  from public.announcement_feed_page(p_limit => 100) where id::text like '%a918%'), '1,3',
  'creator A (city match): sees P1 + P3 only');
insert into t_tap (line) select is((select right(id::text, 1) from public.announcement_feed_page(p_limit => 100)
  where id::text like '%a918%' limit 1), '1', 'feed: pinned post first');
insert into t_tap (line) select is(public.t_count($$select 1 from public.announcement_get('00000000-0000-4000-a918-000000000002')$$),
  0::bigint, 'creator A: brand-only post by id is hidden');
insert into t_tap (line) select is(public.t_count($$select 1 from public.announcement_get('00000000-0000-4000-a918-000000000004')$$),
  0::bigint, 'creator A: non-matching niche post by id is hidden');
insert into t_tap (line) select is(public.t_count($$select 1 from public.announcement_get('00000000-0000-4000-a918-000000000005')$$)
  + public.t_count($$select 1 from public.announcement_get('00000000-0000-4000-a918-000000000006')$$)
  + public.t_count($$select 1 from public.announcement_get('00000000-0000-4000-a918-000000000007')$$),
  0::bigint, 'creator A: draft, expired and unpublished posts are hidden');
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where bucket_id = 'announcement-images'$$),
  1::bigint, 'creator A: only the image of a post they can see');

select public.t_as('00000000-0000-4000-f918-000000000005');
insert into t_tap (line) select is((select string_agg(right(id::text, 1), ',' order by right(id::text, 1))
  from public.announcement_feed_page(p_limit => 100) where id::text like '%a918%'), '1,4',
  'creator B (niche match): sees P1 + P4 only');

select public.t_as('00000000-0000-4000-f918-000000000002');
insert into t_tap (line) select is((select string_agg(right(id::text, 1), ',' order by right(id::text, 1))
  from public.announcement_feed_page(p_limit => 100) where id::text like '%a918%'), '1,2',
  'brand A: sees P1 + P2 only (no creator posts)');
insert into t_tap (line) select is(public.t_count($$select 1 from storage.objects where bucket_id = 'announcement-images'$$),
  2::bigint, 'brand A: images of P1 + P2');

select public.t_as('00000000-0000-4000-f918-000000000006');
insert into t_tap (line) select is(public.t_count('select 1 from public.announcement_feed_page(p_limit => 100)')
  + public.t_count('select 1 from public.announcement_home_card()')
  + public.t_count('select 1 from public.my_badges()')
  + public.t_count($$select 1 from storage.objects where bucket_id = 'announcement-images'$$),
  0::bigint, 'suspended creator: no feed, home card, badges or images');
insert into t_tap (line) select is(public.t_state($$select public.announcement_reply('00000000-0000-4000-a918-000000000001', 'hi')$$),
  '42501', 'suspended creator: cannot reply');

-- Badges before anything is seen
select public.t_as('00000000-0000-4000-f918-000000000004');
insert into t_tap (line) select ok((select unread_announcements from public.my_badges()) >= 2,
  'creator A: unseen posts count as unread');

-- Replies -------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f918-000000000004');
insert into t_tap (line) select is((select body from public.announcement_reply('00000000-0000-4000-a918-000000000001',
  'A here, call me 0300 1234567 or @insta_a')), 'A here, call me [hidden by Mira] or [hidden by Mira]',
  'creator A: reply is masked');
insert into t_tap (line) select is(public.t_state($$select public.announcement_reply('00000000-0000-4000-a918-000000000002', 'x')$$),
  '42501', 'creator A: cannot reply on a brand-only post');
insert into t_tap (line) select is(public.t_state($$select public.announcement_reply('00000000-0000-4000-a918-000000000005', 'x')$$),
  '42501', 'creator A: cannot reply on a draft');
insert into t_tap (line) select is(public.t_state($$select public.announcement_reply('00000000-0000-4000-a918-000000000006', 'x')$$),
  '42501', 'creator A: cannot reply on an expired post');
insert into t_tap (line) select is(public.t_state(format('select public.announcement_reply(%L, %L)',
  '00000000-0000-4000-a918-000000000001', repeat('a', 1001))), 'P0001', 'creator A: replies max 1000 characters');

select public.t_as('00000000-0000-4000-f918-000000000005');
select public.announcement_reply('00000000-0000-4000-a918-000000000001', 'B secret reply');
select public.t_as('00000000-0000-4000-f918-000000000002');
select public.announcement_reply('00000000-0000-4000-a918-000000000001', 'Brand A secret reply');

select public.t_as('00000000-0000-4000-f918-000000000001');
select public.admin_announcement_reply('00000000-0000-4000-a918-000000000001', '00000000-0000-4000-f918-000000000004',
  'Mira to A only');
insert into t_tap (line) select is(public.t_state($$select public.admin_announcement_reply('00000000-0000-4000-a918-000000000003',
  '00000000-0000-4000-f918-000000000005', 'x')$$), '22023', 'admin: cannot reply to someone outside the audience');
insert into t_tap (line) select is(public.t_state($$select public.admin_announcement_reply('00000000-0000-4000-a918-000000000005',
  '00000000-0000-4000-f918-000000000004', 'x')$$), '22023', 'admin: cannot reply under a draft');
insert into t_tap (line) select is((select original_body from public.admin_announcement_thread_page(
  '00000000-0000-4000-a918-000000000001', '00000000-0000-4000-f918-000000000004') where was_masked),
  'A here, call me 0300 1234567 or @insta_a', 'admin: sees the original of a masked reply');
insert into t_tap (line) select is((select string_agg(role || ':' || right(participant_id::text, 1) || ':' || (label like 'P18 Person 2 · P18 Brand A'
    or label like '%· P18 Person ' || right(participant_id::text, 1)), ',' order by role, participant_id)
  from public.admin_announcement_threads_page('00000000-0000-4000-a918-000000000001', p_limit => 100)
  where participant_id::text like '%f918%'), 'brand:2:true,creator:4:true,creator:5:true',
  'admin: replies grouped by user with name + role');
insert into t_tap (line) select is((select unread_threads from public.admin_announcement('00000000-0000-4000-a918-000000000001')),
  2, 'admin: two threads unread (A was answered)');

-- What each user sees of the threads
select public.t_as('00000000-0000-4000-f918-000000000004');
insert into t_tap (line) select is((select string_agg(body || ':' || from_me, ' | ' order by created_at)
  from public.announcement_my_thread_page('00000000-0000-4000-a918-000000000001')),
  'A here, call me [hidden by Mira] or [hidden by Mira]:true | Mira to A only:false',
  'creator A: own reply + Mira''s reply to A, nothing else');
insert into t_tap (line) select is(public.t_count($$select 1 from public.announcement_my_thread_page('00000000-0000-4000-a918-000000000001')
  where body like '%secret%'$$), 0::bigint, 'creator A: never sees B''s or the brand''s reply');
insert into t_tap (line) select is(public.t_count($$select 1 from public.admin_announcement_thread_page('00000000-0000-4000-a918-000000000001',
  '00000000-0000-4000-f918-000000000005')$$)
  + public.t_count($$select 1 from public.admin_announcement_threads_page('00000000-0000-4000-a918-000000000001')$$)
  + public.t_count($$select 1 from public.admin_announcement_seen_page('00000000-0000-4000-a918-000000000001', 'seen')$$)
  + public.t_count($$select 1 from public.admin_announcement_stats('00000000-0000-4000-a918-000000000001')$$)
  + public.t_count($$select 1 from public.admin_announcements_page()$$),
  0::bigint, 'creator A: every admin RPC (threads, other user''s thread, seen, stats, list) gives nothing');
insert into t_tap (line) select is(public.t_state($$select public.admin_announcement_reply('00000000-0000-4000-a918-000000000001',
  '00000000-0000-4000-f918-000000000005', 'x')$$), '42501', 'creator A: cannot write into B''s thread');
insert into t_tap (line) select is(public.t_state($$select public.admin_announcement_save('00000000-0000-4000-a918-000000000009', 'x')$$),
  '42501', 'creator A: cannot create posts by RPC');

select public.t_as('00000000-0000-4000-f918-000000000005');
insert into t_tap (line) select is((select string_agg(body, ' | ') from public.announcement_my_thread_page('00000000-0000-4000-a918-000000000001')),
  'B secret reply', 'creator B: only own reply (not A''s, not Mira''s reply to A, not the brand''s)');
select public.t_as('00000000-0000-4000-f918-000000000002');
insert into t_tap (line) select is((select string_agg(body, ' | ') from public.announcement_my_thread_page('00000000-0000-4000-a918-000000000001')),
  'Brand A secret reply', 'brand A: only own reply (no creator replies)');
select public.t_as('00000000-0000-4000-f918-000000000003');
insert into t_tap (line) select is(public.t_count($$select 1 from public.announcement_my_thread_page('00000000-0000-4000-a918-000000000001')$$),
  0::bigint, 'brand B: nothing from brand A''s thread');

-- Notifications for replies
set local role postgres;
insert into t_tap (line) select is((select count(*) from public.notifications
  where user_id = '00000000-0000-4000-f918-000000000001' and type = 'announcement_reply'
    and link = '/app/admin/announcements/00000000-0000-4000-a918-000000000001?user=00000000-0000-4000-f918-000000000004'),
  1::bigint, 'user reply notifies admin with a link to that thread');
insert into t_tap (line) select is((select string_agg(right(user_id::text, 1), ',') from public.notifications
  where type = 'announcement_reply' and title = 'Mira replied to you' and user_id::text like '%f918%'), '4', 'admin reply notifies only that user');
insert into t_tap (line) select is((select count(*) from public.notifications
  where user_id in (select p.id from public.profiles p where p.role <> 'admin') and type = 'announcement_reply'
    and (body like '%secret%' or body like '%QA-8%' or body like '%P18 Person%')), 0::bigint,
  'no user notification carries another user''s text or name');

-- Seen + badges -------------------------------------------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f918-000000000004');
insert into t_tap (line) select is((select unread_announcements from public.my_badges())
  - (select count(*)::int from public.announcement_feed_page(p_limit => 100) where not seen and id::text not like '%a918%'),
  2, 'creator A badge: P3 unseen + Mira''s unread reply on P1');
select public.announcement_mark_read('00000000-0000-4000-a918-000000000001');
insert into t_tap (line) select is(public.announcement_mark_seen(array['00000000-0000-4000-a918-000000000002',
  '00000000-0000-4000-a918-000000000003']::uuid[]), 1, 'mark seen: only posts the user can see');
insert into t_tap (line) select is((select unread_announcements from public.my_badges())
  - (select count(*)::int from public.announcement_feed_page(p_limit => 100) where not seen and id::text not like '%a918%'),
  0, 'creator A badge: zero after opening');

select public.t_as('00000000-0000-4000-f918-000000000001');
insert into t_tap (line) select is((select audience || '/' || seen from public.admin_announcement_stats('00000000-0000-4000-a918-000000000003')),
  '1/1', 'admin: P3 seen 1 / 1 (suspended creator not counted)');
insert into t_tap (line) select is((select audience || '/' || seen from public.admin_announcement_stats('00000000-0000-4000-a918-000000000004')),
  '1/0', 'admin: P4 seen 0 / 1');
insert into t_tap (line) select is((select string_agg(right(user_id::text, 1), ',') from public.admin_announcement_seen_page(
  '00000000-0000-4000-a918-000000000004', 'unseen')), '5', 'admin: not-seen list');
insert into t_tap (line) select ok((select seen_at is not null from public.admin_announcement_seen_page(
  '00000000-0000-4000-a918-000000000003', 'seen') where user_id = '00000000-0000-4000-f918-000000000004'),
  'admin: seen-by list has who + when');

select public.t_as('00000000-0000-4000-f918-000000000002');
insert into t_tap (line) select is(public.t_count($$select 1 from public.admin_announcement_seen_page('00000000-0000-4000-a918-000000000001', 'seen')$$)
  + public.t_count($$select 1 from public.admin_announcement_seen_page('00000000-0000-4000-a918-000000000001', 'unseen')$$)
  + public.t_count($$select 1 from public.admin_announcement_stats('00000000-0000-4000-a918-000000000001')$$),
  0::bigint, 'brand A: seen list and counts are admin-only');

-- Hide, edit, notify again ----------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f918-000000000001');
select public.admin_announcement_hide_reply((select id from public.admin_announcement_thread_page(
  '00000000-0000-4000-a918-000000000001', '00000000-0000-4000-f918-000000000005') limit 1), true);
select public.t_as('00000000-0000-4000-f918-000000000005');
insert into t_tap (line) select is(public.t_count($$select 1 from public.announcement_my_thread_page('00000000-0000-4000-a918-000000000001')$$),
  0::bigint, 'hidden reply disappears for its author');

select public.t_as('00000000-0000-4000-f918-000000000001');
select public.admin_announcement_save('00000000-0000-4000-a918-000000000004', 'P18 niche post edited',
  p_audience => 'creators', p_niches => array['p18skin']);
set local role postgres;
insert into t_tap (line) select is((select count(*) from public.notifications
  where link like '%00000000-0000-4000-a918-000000000004' and title like 'Updated%'), 0::bigint,
  'edit without "Notify again" notifies nobody');
insert into t_tap (line) select ok((select edited_at is not null from public.announcements
  where id = '00000000-0000-4000-a918-000000000004'), 'edit of a published post is marked edited');
set local role authenticated;
select public.admin_announcement_save('00000000-0000-4000-a918-000000000004', 'P18 niche post edited',
  p_audience => 'creators', p_niches => array['p18skin'], p_notify_again => true);
set local role postgres;
insert into t_tap (line) select is((select string_agg(right(user_id::text, 1), ',') from public.notifications
  where link like '%00000000-0000-4000-a918-000000000004' and title like 'Updated%' and user_id::text like '%f918%'), '5',
  '"Notify again" tells the audience again');

-- Rate limit (shared with messages: 20 a minute) -----------------------------------------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f918-000000000005');
select public.announcement_reply('00000000-0000-4000-a918-000000000004', 'r' || n) from generate_series(1, 19) n;
insert into t_tap (line) select is(public.t_state($$select public.announcement_reply('00000000-0000-4000-a918-000000000004', 'one more')$$),
  'P0001', 'rate limit: the 21st reply in a minute is refused');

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
