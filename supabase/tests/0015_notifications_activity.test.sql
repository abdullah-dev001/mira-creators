-- Notifications + activity checks (0015): own rows only, no client inserts/deletes, brand text has
-- no creator identity, creator text has no brand staff / Mira fee, brand timeline allow-list,
-- anon nothing.
-- Run:  npx supabase db query --remote -f supabase/tests/0015_notifications_activity.test.sql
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

-- Static: grants --------------------------------------------------------------------------------
select public.t_check(not has_table_privilege('authenticated', 'public.notifications', 'INSERT')
  and not has_table_privilege('authenticated', 'public.notifications', 'DELETE')
  and not has_table_privilege('anon', 'public.notifications', 'SELECT')
  and not has_table_privilege('anon', 'public.activity_log', 'SELECT')
  and not has_column_privilege('authenticated', 'public.notifications', 'title', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.notifications', 'user_id', 'UPDATE'),
  'grants: no client insert/delete, update read_at only, anon nothing');
select public.t_check(not has_function_privilege('authenticated',
  'private.notify(uuid[], text, text, text, text, boolean)', 'EXECUTE'),
  'clients cannot call notify()');

-- Data: 1 admin, 2 brand A, 3 brand B, 4 creator A, 5 creator B ----------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f915-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p15-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand", "full_name": "Brand Staff Person"}'
            when n in (4, 5) then '{"role": "creator", "full_name": "Secret Creator Name"}'
            else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f915-000000000001';
update public.profiles set status = 'active'
  where id::text like '00000000-0000-4000-f915-00000000000_' and right(id::text, 1) in ('2','3','4','5');

insert into public.brands (id, name) values
  ('00000000-0000-4000-d915-00000000000a', 'P15 Brand A'),
  ('00000000-0000-4000-d915-00000000000b', 'P15 Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d915-00000000000a', '00000000-0000-4000-f915-000000000002', 'owner'),
  ('00000000-0000-4000-d915-00000000000b', '00000000-0000-4000-f915-000000000003', 'owner');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e915-0000000000c1', '00000000-0000-4000-f915-000000000004', 'XX-00', 'Lahore', 'active');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e915-0000000000c2', '00000000-0000-4000-f915-000000000005', 'XX-00', 'Lahore', 'active');
insert into public.creator_private (creator_id, legal_name, instagram_handle, phone, email) values
  ('00000000-0000-4000-e915-0000000000c1', 'Secret Legal Name', 'secret_handle', '03001234567',
   'secret@example.invalid')
on conflict (creator_id) do update set legal_name = excluded.legal_name,
  instagram_handle = excluded.instagram_handle, phone = excluded.phone, email = excluded.email;
insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a915-00000000000a', '00000000-0000-4000-d915-00000000000a', 'influencer',
   'P15 Campaign A', '{"product": "Lawn"}');
insert into public.campaign_creators (id, project_id, creator_id, creator_fee) values
  ('00000000-0000-4000-b915-0000000000a1', '00000000-0000-4000-a915-00000000000a',
   '00000000-0000-4000-e915-0000000000c1', 50000);
insert into public.threads (id, kind, brand_id) values
  ('00000000-0000-4000-c915-0000000000a1', 'brand_admin', '00000000-0000-4000-d915-00000000000a');

set local role authenticated;

-- Flow: share → approve → invite → accept, messages both ways ------------------------------------
select public.t_as('00000000-0000-4000-f915-000000000001');
select public.admin_share_shortlist('00000000-0000-4000-a915-00000000000a',
  array['00000000-0000-4000-b915-0000000000a1']::uuid[]);
insert into public.messages (thread_id, body) values
  ('00000000-0000-4000-c915-0000000000a1', 'Hello from Mira');

select public.t_as('00000000-0000-4000-f915-000000000002');
select public.t_check(
  (select count(*) from public.notifications where type = 'shortlist') = 1
  and (select title from public.notifications where type = 'shortlist') = '1 creator needs your approval',
  'brand A: one shortlist notification');
select public.t_check((select count(*) from public.notifications where type = 'message') = 1,
  'brand A: message from Mira team');
select public.brand_decide_creator('00000000-0000-4000-b915-0000000000a1', 'approve');
insert into public.messages (thread_id, body) values
  ('00000000-0000-4000-c915-0000000000a1', 'Thanks');
select public.t_check((select unread_notifications from public.my_badges()) = 2,
  'brand A: my_badges counts unread notifications');

select public.t_as('00000000-0000-4000-f915-000000000001');
select public.t_check(
  (select count(*) from public.notifications where type = 'brand_decision' and title ~ 'approved') = 1,
  'admin: brand decision notification');
select public.t_check(
  (select count(*) from public.notifications where type = 'message' and title = 'New message from P15 Brand A') = 1,
  'admin: message from brand');
select public.admin_invite_approved('00000000-0000-4000-a915-00000000000a');

select public.t_as('00000000-0000-4000-f915-000000000004');
select public.t_check(
  (select count(*) from public.notifications where type = 'invite'
     and body = 'P15 Brand A · P15 Campaign A') = 1, 'creator A: invite with brand + project');
select public.creator_respond_invite('00000000-0000-4000-b915-0000000000a1', 'accept');

select public.t_as('00000000-0000-4000-f915-000000000005');
select public.t_check((select count(*) from public.notifications) = 0, 'creator B: nothing');

-- Isolation --------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f915-000000000003');
select public.t_check((select count(*) from public.notifications) = 0, 'brand B: nothing of A');
select public.t_no_write($$update public.notifications set read_at = now()$$,
  'brand B cannot mark others read');
select public.t_raises($$insert into public.notifications (user_id, type, title)
  values ('00000000-0000-4000-f915-000000000003', 'lead', 'x')$$, '42501', 'no client insert (own)');
select public.t_raises($$insert into public.notifications (user_id, type, title)
  values ('00000000-0000-4000-f915-000000000002', 'lead', 'x')$$, '42501', 'no client insert (other)');
select public.t_check((select count(*) from public.project_activity_page(
  '00000000-0000-4000-a915-00000000000a')) = 0, 'brand B: no activity of A');

select public.t_as('00000000-0000-4000-f915-000000000002');
select public.t_raises($$delete from public.notifications$$, '42501', 'no client delete');
select public.t_raises($$update public.notifications set title = 'x'$$, '42501',
  'only read_at is writable');
update public.notifications set read_at = now() where type = 'shortlist';
select public.t_check((select unread_notifications from public.my_badges()) = 1, 'mark own read');

-- No creator identity in brand notifications or timeline ----------------------------------------
reset role;
select public.t_check(not exists (
  select 1 from public.notifications n
  where n.user_id in ('00000000-0000-4000-f915-000000000002', '00000000-0000-4000-f915-000000000003')
    and concat_ws(' ', n.title, n.body, n.link) ~* (
      'Secret|secret_handle|03001234567|e915-0000000000c1|f915-000000000004')),
  'brand notifications carry no creator name/handle/phone/email/ids');
select public.t_check(not exists (
  select 1 from public.notifications n
  where n.user_id = '00000000-0000-4000-f915-000000000004'
    and concat_ws(' ', n.title, n.body, n.link) ~* '(Brand Staff|fee|agency|f915-000000000002)'),
  'creator notifications carry no brand staff or Mira fee');
set local role authenticated;

select public.t_as('00000000-0000-4000-f915-000000000002');
select public.t_check(
  (select count(*) from public.project_activity_page('00000000-0000-4000-a915-00000000000a')
   where action = 'creator_approved') = 1
  and not exists (select 1 from public.project_activity_page('00000000-0000-4000-a915-00000000000a')
                  where action not in ('stage_changed', 'creator_approved', 'creator_passed',
                    'content_sent', 'content_approved', 'changes_requested', 'report_published',
                    'invoice_issued')
                     or meta::text ~* 'Secret|secret_handle'
                     or actor_label = 'Secret Creator Name'),
  'brand A timeline: allow-list only, no creator identity');

select public.t_as('00000000-0000-4000-f915-000000000004');
select public.t_check((select count(*) from public.project_activity_page(
  '00000000-0000-4000-a915-00000000000a')) = 0, 'creator: no project timeline');
select public.t_raises($$select public.admin_today()$$, '42501', 'admin_today: admin only');

select public.t_as('00000000-0000-4000-f915-000000000001');
select public.t_check(
  (select count(*) from public.project_activity_page('00000000-0000-4000-a915-00000000000a')
   where action in ('shortlist_shared', 'creator_invited', 'invite_accepted')) = 3,
  'admin timeline: internal actions');
select public.t_check(
  (select count(*) from public.notifications where type = 'invite_answer') = 1,
  'admin: invite answer');

-- Anon ------------------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_raises($$select * from public.notifications$$, '42501', 'anon: no notifications');
select public.t_raises($$select * from public.activity_log$$, '42501', 'anon: no activity');
select public.t_raises($$select * from public.my_badges()$$, '42501', 'anon: no badges');
select public.t_raises($$select * from public.project_activity_page(
  '00000000-0000-4000-a915-00000000000a')$$, '42501', 'anon: no timeline');

select 'all tests passed' as result;
rollback;
