-- Security tests for profiles, signup and app_settings.
-- Run:  npx supabase db query --remote -f supabase/tests/0002_profiles_auth.test.sql
--  or paste the whole file into the Supabase SQL editor (DEV).
-- Passes when the result is "all tests passed"; any failure stops with "FAIL: ...".
-- Everything is rolled back. (`supabase test db` needs Docker, so this is plain SQL, not pgTAP.)
begin;
set local role postgres;

create function public.t_check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL: %', label; end if;
end;
$$;

-- The statement must be refused with "insufficient privilege".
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

-- Number of rows the statement touched (RLS hides rows instead of raising).
create function public.t_rows(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Fixtures: 1 = asks for admin, 2 = brand, 3 = creator, 4 = no metadata, 5 = junk role
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-a000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'rls-test-' || n || '@example.invalid', 'x', meta::jsonb
from (values
  (1, '{"role": "admin", "status": "active", "full_name": "Sneaky"}'),
  (2, '{"role": "brand"}'),
  (3, '{"role": "creator"}'),
  (4, '{}'),
  (5, '{"role": "superuser"}')
) as u (n, meta);

-- Signup rules
select public.t_check((select role = 'creator' and status = 'pending' from public.profiles
  where id = '00000000-0000-4000-a000-000000000001'), 'signup as admin becomes pending creator');
select public.t_check((select role = 'brand' and status = 'pending' from public.profiles
  where id = '00000000-0000-4000-a000-000000000002'), 'signup as brand is pending brand');
select public.t_check((select count(*) = 3 from public.profiles
  where id::text ~ '-00000000000[345]$' and role = 'creator' and status = 'pending'),
  'creator, missing and junk roles are pending creators');

-- Anonymous visitor
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_denied('select * from public.profiles', 'anon cannot read profiles');
select public.t_denied('update public.profiles set full_name = ''x''', 'anon cannot update profiles');
select public.t_denied('select * from public.app_settings', 'anon cannot read app_settings');
select public.t_denied('select private.is_admin()', 'anon cannot call helpers');

-- Brand user (pending)
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-a000-000000000002", "role": "authenticated"}', true);
select public.t_check((select count(*) = 1 and bool_and(id = '00000000-0000-4000-a000-000000000002')
  from public.profiles), 'user reads only own profile');
select public.t_check((select count(*) = 0 from public.profiles
  where id = '00000000-0000-4000-a000-000000000003'), 'cross-user read returns nothing');
select public.t_denied('update public.profiles set role = ''admin''', 'user cannot make self admin');
select public.t_denied('update public.profiles set status = ''active''', 'user cannot approve self');
select public.t_denied('update public.profiles set must_change_password = true',
  'user cannot set own password flag');
select public.t_check(public.t_rows('update public.profiles set full_name = ''Mine'', theme = ''light''') = 1,
  'user can edit own name and theme');
select public.t_check(public.t_rows('update public.profiles set full_name = ''Hacked''
  where id = ''00000000-0000-4000-a000-000000000003''') = 0, 'user cannot edit another profile');
select public.t_denied('insert into public.profiles (id, role) values (gen_random_uuid(), ''admin'')',
  'user cannot insert profiles');
select public.t_denied('delete from public.profiles', 'user cannot delete profiles');
select public.t_check((select count(*) = 0 from public.app_settings), 'non-admin sees no settings');

-- Make user 1 the admin the way the founder does it (SQL editor: no signed-in user)
set local role postgres;
select set_config('request.jwt.claims', '', true);
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-a000-000000000001';
update public.profiles set must_change_password = true
  where id = '00000000-0000-4000-a000-000000000003';

-- A user with a temporary password cannot just switch the flag off
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-a000-000000000003", "role": "authenticated"}', true);
select public.t_denied('update public.profiles set must_change_password = false',
  'user cannot clear own password flag');

-- Changing the password (what Supabase Auth does) clears it
set local role postgres;
select set_config('request.jwt.claims', '', true);
update auth.users set encrypted_password = 'y' where id = '00000000-0000-4000-a000-000000000003';
select public.t_check((select not must_change_password from public.profiles
  where id = '00000000-0000-4000-a000-000000000003'), 'password change clears the flag');

-- Admin
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-a000-000000000001", "role": "authenticated"}', true);
select public.t_check((select count(*) >= 5 from public.profiles), 'admin reads all profiles');
select public.t_check(public.t_rows('update public.profiles set status = ''active''
  where id = ''00000000-0000-4000-a000-000000000002''') = 1, 'admin can approve another user');
select public.t_check(public.t_rows('update public.profiles set status = ''suspended''
  where id = ''00000000-0000-4000-a000-000000000003''') = 1, 'admin can suspend another user');
select public.t_check(public.t_rows('update public.profiles set role = ''admin'', must_change_password = true
  where id = ''00000000-0000-4000-a000-000000000004''') = 1, 'admin can change another user''s role');
select public.t_denied('update public.profiles set role = ''creator''
  where id = ''00000000-0000-4000-a000-000000000001''', 'admin cannot change own role');
select public.t_denied('update public.profiles set status = ''suspended''
  where id = ''00000000-0000-4000-a000-000000000001''', 'admin cannot change own status');

-- A pending admin has no admin powers
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-a000-000000000004", "role": "authenticated"}', true);
select public.t_check((select count(*) = 1 from public.profiles), 'pending admin reads only self');

-- Rules that must hold for every table and helper
set local role postgres;
select public.t_check(not exists (select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'every public table has RLS on');
select public.t_check((select count(*) = 3 from pg_proc
  where pronamespace = 'private'::regnamespace and proname in ('is_admin', 'my_role', 'is_active')
    and prosecdef and provolatile = 's' and proconfig @> array['search_path=""']),
  'helpers are security definer, stable, empty search_path');

select 'all tests passed' as result;
rollback;
