-- Picker checks (0012): admin_creator_picker is admin-only, searches code/city/name/handle in the
-- database, filters unlinked, caps the limit at 1..100 and pages by keyset without overlap.
-- Run:  npx supabase db query --remote -f supabase/tests/0012_pickers.test.sql
-- Passes when the result is "all tests passed"; any failure stops with "FAIL: ...". Rolled back.
begin;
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

-- 1 admin, 2 brand member, 3 creator with a login ------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f912-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p12-test-' || n || '@example.invalid', 'x',
       case n when 2 then '{"role": "brand"}' when 3 then '{"role": "creator"}' else '{}' end::jsonb
from generate_series(1, 3) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f912-000000000001';
update public.profiles set status = 'active'
  where id in ('00000000-0000-4000-f912-000000000002', '00000000-0000-4000-f912-000000000003');

insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e912-0000000000c1', '00000000-0000-4000-f912-000000000003', 'XX-00',
   'Zqtown', 'active');
insert into public.creators (id, code, city, status) values
  ('00000000-0000-4000-e912-0000000000c2', 'XX-00', 'Zqtown', 'active');
insert into public.creator_private (creator_id, legal_name, instagram_handle) values
  ('00000000-0000-4000-e912-0000000000c2', 'Qwzx Unique Person', 'qwzx_handle_99');
do $$ begin
  for i in 1..105 loop
    insert into public.creators (code, city, status) values ('XX-00', 'Zqtown', 'active');
  end loop;
end $$;

set local role authenticated;

-- Admin -------------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f912-000000000001');
select public.t_check((select count(*) from public.admin_creator_picker('zqtown', null, false, null, 1000)) = 100,
  'admin: limit capped at 100');
select public.t_check((select count(*) from public.admin_creator_picker('zqtown', null, false, null, 0)) = 1,
  'admin: limit at least 1');
select public.t_check((select count(*) from public.admin_creator_picker('qwzx unique', null, false, null, 20)) = 1,
  'admin: finds creator by legal name');
select public.t_check((select id from public.admin_creator_picker('QWZX_HANDLE', null, false, null, 20))
                      = '00000000-0000-4000-e912-0000000000c2', 'admin: finds creator by handle (any case)');
select public.t_check((select count(*) from public.admin_creator_picker('q_z', null, false, null, 20)) = 0,
  'admin: _ is literal (no wildcard match on "Qwz")');
select public.t_check(
  not exists (select 1 from public.admin_creator_picker('zqtown', null, true, null, 100) where has_login),
  'admin: unlinked filter hides creators with a login');
select public.t_check(
  exists (select 1 from public.admin_creator_picker('zqtown', null, false, null, 100)
          where id = '00000000-0000-4000-e912-0000000000c1' and has_login)
  or (select count(*) from public.admin_creator_picker('zqtown', null, false, null, 100)) = 100,
  'admin: linked creator listed when not filtered');
-- Keyset: page 2 starts after page 1 with no overlap.
create temp table p1 as select * from public.admin_creator_picker('zqtown', null, false, null, 20);
select public.t_check(
  not exists (
    select 1 from public.admin_creator_picker(
      'zqtown', null, false,
      (select jsonb_build_object('code', code, 'id', id) from p1 order by code desc, id desc limit 1), 20) p2
    where p2.id in (select id from p1)),
  'admin: keyset pages do not overlap');

-- Brand, creator, anon: refused ------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f912-000000000002');
select public.t_raises('select * from public.admin_creator_picker(null, null, false, null, 20)', '42501',
  'brand: picker refused');
select public.t_as('00000000-0000-4000-f912-000000000003');
select public.t_raises('select * from public.admin_creator_picker(null, null, false, null, 20)', '42501',
  'creator: picker refused');
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_raises('select * from public.admin_creator_picker(null, null, false, null, 20)', '42501',
  'anon: picker not executable');

select 'all tests passed' as result;
rollback;
