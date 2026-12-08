-- Security tests for brands, brand_members, creators, creator_private and the admin RPCs (P04).
-- Run:  npx supabase db query --remote -f supabase/tests/0004_brands_creators.test.sql
-- Passes when the result is "all tests passed"; any failure stops with "FAIL: ...". Rolled back.
begin;
set local role postgres;

create function public.t_check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL: %', label; end if;
end;
$$;

create function public.t_denied(stmt text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when insufficient_privilege then
    return;
  end;
  raise exception 'FAIL: % (statement was allowed)', label;
end;
$$;

create function public.t_rows(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end;
$$;

create function public.t_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Users: 1 admin, 2 member of brand A, 3 member of brand B, 4 creator A, 5 creator B,
--        6 pending brand signup, 7 pending creator signup
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-c000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p04-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3, 6) then '{"role": "brand"}' else '{}' end::jsonb
from generate_series(1, 7) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-c000-000000000001';
update public.profiles set status = 'active'
  where id in ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-c000-000000000003',
               '00000000-0000-4000-c000-000000000004', '00000000-0000-4000-c000-000000000005');

insert into public.brands (id, name, notes_internal) values
  ('00000000-0000-4000-d000-00000000000a', 'Test brand A', 'secret A'),
  ('00000000-0000-4000-d000-00000000000b', 'Test brand B', 'secret B');
insert into public.brand_members (brand_id, user_id) values
  ('00000000-0000-4000-d000-00000000000a', '00000000-0000-4000-c000-000000000002'),
  ('00000000-0000-4000-d000-00000000000b', '00000000-0000-4000-c000-000000000003');

insert into public.creators (id, user_id, code, city) values
  ('00000000-0000-4000-e000-00000000000a', '00000000-0000-4000-c000-000000000004', 'XX-00', 'Lahore'),
  ('00000000-0000-4000-e000-00000000000b', '00000000-0000-4000-c000-000000000005', 'XX-00', 'Karachi');
insert into public.creator_private (creator_id, legal_name, phone, admin_notes, rating) values
  ('00000000-0000-4000-e000-00000000000a', 'Creator A', '+923000000001', 'note A', 4),
  ('00000000-0000-4000-e000-00000000000b', 'Creator B', '+923000000002', 'note B', 3);

select public.t_check((select code like 'LH-%' from public.creators
  where id = '00000000-0000-4000-e000-00000000000a'), 'creator code comes from the city');
select public.t_check((select code like 'KR-%' from public.creators
  where id = '00000000-0000-4000-e000-00000000000b'), 'Karachi prefix is KR');

-- Anonymous visitor: nothing at all
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_denied('select id from public.brands', 'anon cannot read brands');
select public.t_denied('select * from public.brand_members', 'anon cannot read brand members');
select public.t_denied('select * from public.creators', 'anon cannot read creators');
select public.t_denied('select * from public.creator_private', 'anon cannot read creator_private');
select public.t_denied('select public.admin_pending_accounts()', 'anon cannot list pending accounts');

set local role authenticated;

-- Brand member (A): own brand only, never creators or creator private data
select public.t_as('00000000-0000-4000-c000-000000000002');
select public.t_check((select count(*) = 0 from public.creators), 'brand reads no creators');
select public.t_check((select count(*) = 0 from public.creator_private),
  'brand reads no creator_private');
select public.t_check((select count(*) = 1 from public.brands
  where id = '00000000-0000-4000-d000-00000000000a'), 'brand reads its own brand');
select public.t_check((select count(*) = 0 from public.brands
  where id = '00000000-0000-4000-d000-00000000000b'), 'brand cannot read another brand');
select public.t_check((select count(*) = 1 from public.brand_members),
  'brand reads only its own membership');
select public.t_denied('select notes_internal from public.brands',
  'brand cannot read notes_internal');
select public.t_check(public.t_rows('update public.brands set name = ''x''') = 0,
  'brand cannot update brands');
select public.t_check(public.t_rows('update public.creators set vetted = true') = 0,
  'brand cannot update creators');
select public.t_check(public.t_rows('update public.creator_private set phone = ''1''') = 0,
  'brand cannot update creator_private');
select public.t_denied('insert into public.brands (name) values (''x'')',
  'brand cannot insert brands');
select public.t_denied('insert into public.brand_members (brand_id, user_id) values
  (''00000000-0000-4000-d000-00000000000b'', ''00000000-0000-4000-c000-000000000002'')',
  'brand cannot join another brand');
select public.t_denied('insert into public.creators (code) values (''XX-00'')',
  'brand cannot insert creators');
select public.t_denied('select public.admin_brand_notes(''00000000-0000-4000-d000-00000000000a'')',
  'brand cannot call admin_brand_notes');
select public.t_denied('select * from public.admin_brand_members(''00000000-0000-4000-d000-00000000000a'')',
  'brand cannot call admin_brand_members');
select public.t_denied('select * from public.admin_pending_accounts()',
  'brand cannot list pending accounts');
select public.t_denied('select public.admin_approve_account(''00000000-0000-4000-c000-000000000006'',
  ''00000000-0000-4000-d000-00000000000a'')', 'brand cannot approve accounts');

-- Creator (A): own rows only; edits only the allowed columns
select public.t_as('00000000-0000-4000-c000-000000000004');
select public.t_check((select count(*) = 1 from public.creators), 'creator reads only own creator');
select public.t_check((select count(*) = 0 from public.creators
  where id = '00000000-0000-4000-e000-00000000000b'), 'creator cannot read another creator');
select public.t_check((select count(*) = 1 from public.creator_private),
  'creator reads only own private row');
select public.t_check((select count(*) = 0 from public.creator_private
  where creator_id = '00000000-0000-4000-e000-00000000000b'),
  'creator cannot read another creator''s private row');
select public.t_check((select count(*) = 0 from public.brands), 'creator reads no brands');
select public.t_check(public.t_rows('update public.creator_private set phone = ''1''
  where creator_id = ''00000000-0000-4000-e000-00000000000b''') = 0,
  'creator cannot update another creator''s private row');
select public.t_check(public.t_rows('update public.creators set niches = ''{lawn}''
  where id = ''00000000-0000-4000-e000-00000000000b''') = 0,
  'creator cannot update another creator');
select public.t_check(public.t_rows('update public.creator_private set phone = ''+923001112223'',
  email = ''new@example.invalid'', payout_method = ''jazzcash'',
  payout_account = ''{"number": "03001112223"}''') = 1,
  'creator updates own contact + payout');
select public.t_check(public.t_rows('update public.creators set niches = ''{lawn,grwm}'',
  content_styles = ''{grwm}'', city = ''Lahore''') = 1,
  'creator updates own niches, styles, city');
select public.t_denied('update public.creator_private set admin_notes = ''x''',
  'creator cannot change admin_notes');
select public.t_denied('update public.creator_private set rating = 5',
  'creator cannot change rating');
select public.t_denied('update public.creator_private set rate_card = ''{"reel": 1}''',
  'creator cannot change rate_card');
select public.t_denied('update public.creator_private set legal_name = ''x''',
  'creator cannot change legal_name');
select public.t_denied('update public.creator_private set instagram_handle = ''x''',
  'creator cannot change handles');
select public.t_denied('update public.creator_private set followers_exact = ''{"instagram": 1}''',
  'creator cannot change followers_exact');
select public.t_denied('update public.creators set vetted = true', 'creator cannot vet self');
select public.t_denied('update public.creators set status = ''paused''',
  'creator cannot change status');
select public.t_denied('update public.creators set tier = ''macro''', 'creator cannot change tier');
select public.t_denied('update public.creators set code = ''LH-99''', 'creator cannot change code');
select public.t_denied('update public.creators set user_id = null', 'creator cannot unlink login');
select public.t_denied('insert into public.creators (code) values (''XX-00'')',
  'creator cannot insert creators');
select public.t_denied('insert into public.creator_private (creator_id) values
  (''00000000-0000-4000-e000-00000000000b'')', 'creator cannot insert creator_private');
select public.t_check(public.t_rows('delete from public.creators') = 0,
  'creator cannot delete creators');
select public.t_denied('select * from public.admin_pending_accounts()',
  'creator cannot list pending accounts');

-- Pending brand user: nothing
select public.t_as('00000000-0000-4000-c000-000000000006');
select public.t_check((select count(*) = 0 from public.brands), 'pending user reads no brands');
select public.t_check((select count(*) = 0 from public.creators), 'pending user reads no creators');

-- Admin
select public.t_as('00000000-0000-4000-c000-000000000001');
select public.t_check((select count(*) >= 2 from public.brands), 'admin reads brands');
select public.t_check((select count(*) >= 2 from public.creator_private),
  'admin reads creator_private');
select public.t_check(public.admin_brand_notes('00000000-0000-4000-d000-00000000000a') = 'secret A',
  'admin reads brand notes');
select public.t_check((select count(*) = 1 from public.admin_brand_members(
  '00000000-0000-4000-d000-00000000000a')), 'admin lists brand members');
select public.t_check((select count(*) >= 2 from public.admin_pending_accounts()),
  'admin lists pending accounts');
select public.t_check(public.t_rows('update public.creator_private set admin_notes = ''ok'',
  rating = 5 where creator_id = ''00000000-0000-4000-e000-00000000000a''') = 1,
  'admin updates admin-only creator fields');
select public.t_denied('update public.creators set code = ''LH-99''', 'codes never change');
select public.t_denied('select public.admin_approve_account(''00000000-0000-4000-c000-000000000001'')',
  'admin cannot approve own account');
select public.admin_approve_account('00000000-0000-4000-c000-000000000006',
  '00000000-0000-4000-d000-00000000000a');
select public.admin_approve_account('00000000-0000-4000-c000-000000000007', null, null, 'Islamabad');

set local role postgres;
select public.t_check((select status = 'active' from public.profiles
  where id = '00000000-0000-4000-c000-000000000006'), 'approved brand user is active');
select public.t_check(exists (select 1 from public.brand_members
  where user_id = '00000000-0000-4000-c000-000000000006'
    and brand_id = '00000000-0000-4000-d000-00000000000a'), 'approved brand user is linked');
select public.t_check((select code like 'IS-%' from public.creators
  where user_id = '00000000-0000-4000-c000-000000000007'), 'approved creator gets a creator row');
select public.t_check(exists (select 1 from public.creator_private p join public.creators c
  on c.id = p.creator_id where c.user_id = '00000000-0000-4000-c000-000000000007'),
  'approved creator gets a private row');
select public.t_check(not exists (select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'every public table has RLS on');

select 'all tests passed' as result;
rollback;
