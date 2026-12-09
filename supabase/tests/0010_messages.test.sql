-- Security tests for messages (P10): thread kinds, party isolation, project thread rules, masking,
-- length cap, rate limit, attachments path, unread counts, anon.
-- Run:  npx supabase db query --remote -f supabase/tests/0010_messages.test.sql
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

-- Users: 1 admin, 2 brand A member, 3 creator A, 4 creator B, 5 brand B member
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f910-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p10-test-' || n || '@example.invalid', 'x',
       case when n in (2, 5) then '{"role": "brand"}' when n in (3, 4) then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active', full_name = 'Admin Person'
  where id = '00000000-0000-4000-f910-000000000001';
update public.profiles set status = 'active', full_name = 'Person ' || right(id::text, 1)
  where id::text like '00000000-0000-4000-f910-00000000000_' and right(id::text, 1) <> '1';

insert into public.brands (id, name) values
  ('00000000-0000-4000-d910-00000000000a', 'P10 Brand A'),
  ('00000000-0000-4000-d910-00000000000b', 'P10 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d910-00000000000a', '00000000-0000-4000-f910-000000000002', 'owner'),
  ('00000000-0000-4000-d910-00000000000b', '00000000-0000-4000-f910-000000000005', 'owner');

insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e910-0000000000c1', '00000000-0000-4000-f910-000000000003', 'XX-00',
   'Lahore', 'active'),
  ('00000000-0000-4000-e910-0000000000c2', '00000000-0000-4000-f910-000000000004', 'XX-00',
   'Karachi', 'active');

insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a910-00000000000a', '00000000-0000-4000-d910-00000000000a', 'influencer',
   'P10 Campaign', '{"product": "Lawn"}');

-- Creator A is contracted on the project; creator B is only suggested (not told yet).
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status) values
  ('00000000-0000-4000-b910-0000000000a1', '00000000-0000-4000-a910-00000000000a',
   '00000000-0000-4000-e910-0000000000c1', 'contracted'),
  ('00000000-0000-4000-b910-0000000000a2', '00000000-0000-4000-a910-00000000000a',
   '00000000-0000-4000-e910-0000000000c2', 'suggested');
alter table public.campaign_creators enable trigger guard_campaign_creator;

create temp table t_ids (label text primary key, id uuid) on commit drop;
grant all on t_ids to anon, authenticated;

-- Masking (pure function) -------------------------------------------------------------------------

select public.t_check(private.mask_contact_text(v) = '[hidden by Mira]', 'masked: ' || v)
from unnest(array[
  '0300 123 4567', '03001234567', '0300-1234567', '0321.123.4567', '+92 300 1234567',
  '+923001234567', '0092 300 1234567', '92 300 1234567', '300 1234567',
  '0 3 0 0 1 2 3 4 5 6 7', '+44 20 7946 0958 12', 'name@gmail.com', 'name (at) gmail.com',
  '@noor.lawn', '@ayesha_k', 'instagram.com/x', 'www.instagram.com/x', 'https://tiktok.com/@x',
  'wa.me/923001234567', 'https://wa.me/923001234567', 'chat.whatsapp.com/AbC', 'linktr.ee/noor',
  'fb.me/noor', 't.me/noor']) as v;

select public.t_check(private.mask_contact_text(v) = v, 'kept: ' || v)
from unnest(array[
  'PKR 18,000', 'Rs 18000-25000', 'Budget 1,50,000 for 3 reels', 'Deadline 2026-12-09 at 5:30',
  'Can we shoot 2 reels + 3 stories?', 'Thanks! See you soon.']) as v;

select public.t_check(private.mask_contact_text('DM me @noor.lawn or call 0300 123 4567 ok')
  = 'DM me [hidden by Mira] or call [hidden by Mira] ok', 'masked inside a sentence');

-- Threads -----------------------------------------------------------------------------------------

set local role authenticated;
select public.t_as('00000000-0000-4000-f910-000000000001');
insert into t_ids values
  ('brandA', public.admin_open_thread(p_brand => '00000000-0000-4000-d910-00000000000a')),
  ('brandB', public.admin_open_thread(p_brand => '00000000-0000-4000-d910-00000000000b')),
  ('creatorA', public.admin_open_thread(p_creator => '00000000-0000-4000-e910-0000000000c1')),
  ('creatorB', public.admin_open_thread(p_creator => '00000000-0000-4000-e910-0000000000c2')),
  ('creatorAproject', public.admin_open_thread(
     p_creator => '00000000-0000-4000-e910-0000000000c1',
     p_project => '00000000-0000-4000-a910-00000000000a'));
select public.t_check((select public.admin_open_thread(
  p_brand => '00000000-0000-4000-d910-00000000000a')) = (select id from t_ids where label = 'brandA'),
  'admin_open_thread reuses the thread');

-- Brand↔creator: impossible, even for admin and even without RLS.
select public.t_raises($$insert into public.threads (kind, brand_id, creator_id) values
  ('brand_admin', '00000000-0000-4000-d910-00000000000a', '00000000-0000-4000-e910-0000000000c1')$$,
  '23514', 'admin: brand thread with a creator refused');
select public.t_raises($$insert into public.threads (kind, brand_id, creator_id) values
  ('creator_admin', '00000000-0000-4000-d910-00000000000a', '00000000-0000-4000-e910-0000000000c1')$$,
  '23514', 'admin: creator thread with a brand refused');
select public.t_raises($$select public.admin_open_thread(
  p_brand => '00000000-0000-4000-d910-00000000000a',
  p_creator => '00000000-0000-4000-e910-0000000000c1')$$, '22023', 'admin_open_thread: one side');
-- Creator project thread: the creator must be on the project (invited onward).
select public.t_raises($$select public.admin_open_thread(
  p_creator => '00000000-0000-4000-e910-0000000000c2',
  p_project => '00000000-0000-4000-a910-00000000000a')$$,
  '23514', 'creator not on the project: refused');
select public.t_raises($$select public.admin_open_thread(
  p_brand => '00000000-0000-4000-d910-00000000000b',
  p_project => '00000000-0000-4000-a910-00000000000a')$$,
  '23514', 'other brand''s project: refused');
select public.t_raises($$update public.threads set creator_id = '00000000-0000-4000-e910-0000000000c2'
  where id = (select id from t_ids where label = 'creatorA')$$, '42501',
  'thread sides cannot be changed (no column grant)');

set local role postgres;
select public.t_raises($$insert into public.threads (kind, brand_id, creator_id) values
  ('brand_admin', '00000000-0000-4000-d910-00000000000a', '00000000-0000-4000-e910-0000000000c1')$$,
  '23514', 'no RLS: brand↔creator thread still impossible');
select public.t_raises($$update public.threads set project_id = '00000000-0000-4000-a910-00000000000a'
  where id = (select id from t_ids where label = 'brandA')$$, '23514',
  'no RLS: thread sides cannot change');

-- Brand A ----------------------------------------------------------------------------------------

set local role authenticated;
select public.t_as('00000000-0000-4000-f910-000000000002');
select public.t_check((select count(*) = 1 from public.threads), 'brand A sees one thread');
select public.t_check((select count(*) = 0 from public.threads
  where id <> (select id from t_ids where label = 'brandA')), 'brand A: no other thread');
select public.t_check((select count(*) = 1 and bool_and(title = 'Mira team') and
  bool_and(brand_id is null and creator_id is null) from public.list_threads()),
  'brand A list: own thread, titled Mira team, no ids');
select public.t_check((select public.my_default_thread()) = (select id from t_ids
  where label = 'brandA'), 'brand A default thread is the existing one');
select public.t_raises($$insert into public.threads (kind, brand_id) values
  ('brand_admin', '00000000-0000-4000-d910-00000000000a')$$, '42501', 'brand cannot create threads');
select public.t_raises($$insert into public.threads (kind, brand_id, creator_id) values
  ('brand_admin', '00000000-0000-4000-d910-00000000000a', '00000000-0000-4000-e910-0000000000c1')$$,
  '42501', 'brand cannot create a brand↔creator thread');
select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, 'hi')$$,
  (select id from t_ids where label = 'brandB')), '42501', 'brand A cannot write to brand B');
select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, 'hi')$$,
  (select id from t_ids where label = 'creatorA')), '42501', 'brand cannot write to a creator');

insert into public.messages (thread_id, body)
  values ((select id from t_ids where label = 'brandA'), 'Our number is 0300 123 4567, email ceo@brand.pk');
select public.t_check((select body = 'Our number is [hidden by Mira], email [hidden by Mira]'
  and was_masked from public.messages), 'brand message masked');
select public.t_check((select count(*) = 0 from public.message_originals),
  'brand cannot read originals');

-- Brand B cannot read brand A's thread.
select public.t_as('00000000-0000-4000-f910-000000000005');
select public.t_check((select count(*) = 1 from public.threads), 'brand B sees one thread');
select public.t_check((select count(*) = 0 from public.messages), 'brand B reads no brand A messages');
select public.t_check((select count(*) = 0 from public.thread_messages(
  (select id from t_ids where label = 'brandA'))), 'brand B: thread_messages of brand A empty');
select public.t_raises(format($$select public.mark_thread_read(%L)$$,
  (select id from t_ids where label = 'brandA')), '42501', 'brand B cannot mark brand A read');
select public.t_check(not private.can_use_message_object(
  (select id from t_ids where label = 'brandA') || '/' || gen_random_uuid() || '.jpg'),
  'brand B cannot use brand A''s file folder');

-- Creators ---------------------------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f910-000000000003');
select public.t_check((select count(*) = 2 from public.threads), 'creator A sees own 2 threads');
select public.t_check((select bool_and(kind = 'creator_admin') from public.threads),
  'creator A sees creator threads only');
select public.t_check((select count(*) = 0 from public.thread_messages(
  (select id from t_ids where label = 'creatorB'))), 'creator A cannot read creator B');
select public.t_check((select count(*) = 0 from public.thread_messages(
  (select id from t_ids where label = 'brandA'))), 'creator A cannot read the brand thread');
select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, 'hi')$$,
  (select id from t_ids where label = 'creatorB')), '42501', 'creator A cannot write to creator B');
select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, 'hi')$$,
  (select id from t_ids where label = 'brandA')), '42501', 'creator cannot write to a brand');
select public.t_check(private.can_use_message_object(
  (select id from t_ids where label = 'creatorA') || '/' || gen_random_uuid() || '.pdf'),
  'creator A can use own file folder');
select public.t_check(not private.can_use_message_object(
  (select id from t_ids where label = 'creatorB') || '/' || gen_random_uuid() || '.pdf'),
  'creator A cannot use creator B''s folder');
select public.t_check(not private.can_use_message_object(
  (select id from t_ids where label = 'creatorA') || '/../x.pdf'), 'bad path refused');
select public.t_raises(format($$insert into public.messages (thread_id, body, attachments)
  values (%L, '', '[{"path": "%s/%s.jpg", "name": "x"}]')$$,
  (select id from t_ids where label = 'creatorA'), (select id from t_ids where label = 'creatorA'),
  gen_random_uuid()), '22023', 'attachment must be uploaded');
select public.t_raises(format($$insert into public.messages (thread_id, body, attachments)
  values (%L, '', '[{"path": "%s/%s.jpg", "name": "x"}]')$$,
  (select id from t_ids where label = 'creatorA'), (select id from t_ids where label = 'creatorB'),
  gen_random_uuid()), '22023', 'attachment path must be the thread''s');

insert into public.messages (thread_id, body) values
  ((select id from t_ids where label = 'creatorA'), 'my insta @ayesha_k and wa.me/923001234567');
select public.t_check((select body = 'my insta [hidden by Mira] and [hidden by Mira]' from
  public.thread_messages((select id from t_ids where label = 'creatorA'))
  where is_me), 'creator message masked');
select public.t_check((select original_body is null from public.thread_messages(
  (select id from t_ids where label = 'creatorA')) where is_me), 'creator gets no original');

select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, %L)$$,
  (select id from t_ids where label = 'creatorA'), repeat('a', 4001)), 'P0001',
  'length cap 4000');
select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, '  ')$$,
  (select id from t_ids where label = 'creatorA')), '23514', 'empty message refused');

-- Rate limit: creator B sends 20 in a minute, the 21st is refused.
select public.t_as('00000000-0000-4000-f910-000000000004');
select public.t_check((select count(*) = 1 from public.threads), 'creator B sees one thread');
do $$
begin
  for i in 1..20 loop
    insert into public.messages (thread_id, body)
      values ((select id from t_ids where label = 'creatorB'), 'message ' || i);
  end loop;
end;
$$;
select public.t_raises(format($$insert into public.messages (thread_id, body) values (%L, 'one more')$$,
  (select id from t_ids where label = 'creatorB')), 'P0001', 'rate limit after 20 a minute');

-- Admin ------------------------------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f910-000000000001');
-- Only this test's threads (DEV also holds real ones).
select public.t_check((select count(*) = 5 from public.list_threads() l
                       join public.threads t on t.id = l.id
                       where t.brand_id::text like '00000000-0000-4000-d910-%'
                          or t.creator_id::text like '00000000-0000-4000-e910-%'),
  'admin sees all threads');
select public.t_check((select original_body = 'Our number is 0300 123 4567, email ceo@brand.pk'
  from public.thread_messages((select id from t_ids where label = 'brandA')) where was_masked),
  'admin sees the original');
select public.t_check((select count(*) = 2 from public.message_originals o
                       join public.messages m on m.id = o.message_id
                       where m.sender_id::text like '00000000-0000-4000-f910-%'),
  'admin reads message_originals');
insert into public.messages (thread_id, body) values
  ((select id from t_ids where label = 'brandA'), 'Reach us at hello@miracreators.online');
select public.t_check((select body like '%hello@miracreators.online' and not was_masked
  from public.messages where sender_id = '00000000-0000-4000-f910-000000000001'),
  'admin messages are not masked');

-- Unread: brand A has one unread admin message; reading clears it.
select public.t_as('00000000-0000-4000-f910-000000000002');
select public.t_check((select unread_messages = 1 and unread_threads = 1
  from public.my_unread_counts()), 'brand A has 1 unread');
select public.t_check((select sender_label = 'Mira team' and from_mira
  and to_jsonb(m)::text not like '%f910-000000000001%'
  from public.thread_messages((select id from t_ids where label = 'brandA')) m where not is_me),
  'brand sees "Mira team", never the admin id');
select public.mark_thread_read((select id from t_ids where label = 'brandA'));
select public.t_check((select unread_messages = 0 from public.my_unread_counts()),
  'mark read clears unread');

-- Creator default thread is the existing general one.
select public.t_as('00000000-0000-4000-f910-000000000003');
select public.t_check((select public.my_default_thread()) = (select id from t_ids
  where label = 'creatorA'), 'creator default thread is the general one');

-- Anon gets nothing --------------------------------------------------------------------------------

set local role anon;
select public.t_as(null);
select public.t_raises('select count(*) from public.threads', '42501', 'anon: threads');
select public.t_raises('select count(*) from public.messages', '42501', 'anon: messages');
select public.t_raises('select count(*) from public.message_originals', '42501', 'anon: originals');
select public.t_raises('select * from public.list_threads()', '42501', 'anon: list_threads');
select public.t_raises('select * from public.my_unread_counts()', '42501', 'anon: unread');
select public.t_raises('select public.my_default_thread()', '42501', 'anon: default thread');

select 'all tests passed' as result;
rollback;
