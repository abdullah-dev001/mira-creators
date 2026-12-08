-- Security tests for leads and creator_applications.
-- Run:  npx supabase db query --remote -f supabase/tests/0005_website_leads.test.sql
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

-- Fixtures: 1 = active admin, 2 = active brand, 3 = active creator, 4 = pending admin
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-a000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'rls-test-' || n || '@example.invalid', 'x', '{}'::jsonb
from generate_series(1, 4) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-a000-000000000001';
update public.profiles set role = 'brand', status = 'active'
  where id = '00000000-0000-4000-a000-000000000002';
update public.profiles set status = 'active'
  where id = '00000000-0000-4000-a000-000000000003';
update public.profiles set role = 'admin'
  where id = '00000000-0000-4000-a000-000000000004';

insert into public.leads (id, name, email, phone, message)
values ('00000000-0000-4000-b000-000000000001', 'Test lead', 'lead@example.invalid',
        '+923001234567', 'hello');
insert into public.creator_applications (id, full_name, email, phone)
values ('00000000-0000-4000-b000-000000000002', 'Test creator', 'creator@example.invalid',
        '+923001234568');

-- Anonymous visitor
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_denied('select * from public.leads', 'anon cannot read leads');
select public.t_denied('insert into public.leads (name) values (''x'')', 'anon cannot insert leads');
select public.t_denied('update public.leads set status = ''won''', 'anon cannot update leads');
select public.t_denied('delete from public.leads', 'anon cannot delete leads');
select public.t_denied('select * from public.creator_applications', 'anon cannot read applications');
select public.t_denied('insert into public.creator_applications (full_name) values (''x'')',
  'anon cannot insert applications');
select public.t_denied('update public.creator_applications set status = ''accepted''',
  'anon cannot update applications');

-- Brand, creator and pending admin: no rows, no inserts, no deletes
set local role authenticated;
do $$
declare
  uid text;
begin
  foreach uid in array array['00000000-0000-4000-a000-000000000002',
                             '00000000-0000-4000-a000-000000000003',
                             '00000000-0000-4000-a000-000000000004'] loop
    perform set_config('request.jwt.claims',
      json_build_object('sub', uid, 'role', 'authenticated')::text, true);
    perform public.t_check((select count(*) = 0 from public.leads), uid || ' reads no leads');
    perform public.t_check((select count(*) = 0 from public.creator_applications),
      uid || ' reads no applications');
    perform public.t_check(public.t_rows('update public.leads set status = ''won''') = 0,
      uid || ' updates no leads');
    perform public.t_check(public.t_rows(
      'update public.creator_applications set status = ''accepted''') = 0,
      uid || ' updates no applications');
    perform public.t_denied('insert into public.leads (name) values (''x'')',
      uid || ' cannot insert leads');
    perform public.t_denied('insert into public.creator_applications (full_name) values (''x'')',
      uid || ' cannot insert applications');
    perform public.t_denied('delete from public.leads', uid || ' cannot delete leads');
  end loop;
end;
$$;

-- Active admin: reads and moves the pipeline, cannot rewrite what was submitted
select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-a000-000000000001", "role": "authenticated"}', true);
select public.t_check((select count(*) >= 1 from public.leads), 'admin reads leads');
select public.t_check((select count(*) >= 1 from public.creator_applications),
  'admin reads applications');
select public.t_check(public.t_rows('update public.leads set status = ''contacted'',
  next_follow_up = current_date, notes = ''called''
  where id = ''00000000-0000-4000-b000-000000000001''') = 1, 'admin updates lead pipeline');
select public.t_check(public.t_rows('update public.creator_applications set status = ''reviewing''
  where id = ''00000000-0000-4000-b000-000000000002''') = 1, 'admin updates application status');
select public.t_denied('update public.leads set message = ''edited''',
  'admin cannot rewrite submitted lead text');
select public.t_denied('insert into public.leads (name) values (''x'')',
  'admin cannot insert leads from the client');
select public.t_denied('delete from public.creator_applications',
  'admin cannot delete applications from the client');

set local role postgres;
select public.t_check(not exists (select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'every public table has RLS on');

select 'all tests passed' as result;
rollback;
