-- Security tests for creator_admin, services, brand_services, service_teasers, request_service_demo,
-- admin_convert_lead_to_brand and admin_accept_application (Step 6b).
-- Run:  npx supabase db query --remote -f supabase/tests/0005c_services_creator_admin.test.sql
-- Passes when the result is "all tests passed"; any failure stops with "FAIL: ...". Rolled back.
begin;
set local role postgres;

create function public.t_check(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAIL: %', label; end if;
end;
$$;

-- Passes when the statement fails with the given SQLSTATE.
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

-- Users: 1 admin, 2 member of brand A, 3 member of brand B, 4 creator, 5 suspended member of A
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p05-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3, 5) then '{"role": "brand"}' else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f000-000000000001';
update public.profiles set status = 'active'
  where id in ('00000000-0000-4000-f000-000000000002', '00000000-0000-4000-f000-000000000003',
               '00000000-0000-4000-f000-000000000004');
update public.profiles set status = 'suspended' where id = '00000000-0000-4000-f000-000000000005';

insert into public.brands (id, name) values
  ('00000000-0000-4000-d100-00000000000a', 'P05 brand A'),
  ('00000000-0000-4000-d100-00000000000b', 'P05 brand B');
insert into public.brand_members (brand_id, user_id) values
  ('00000000-0000-4000-d100-00000000000a', '00000000-0000-4000-f000-000000000002'),
  ('00000000-0000-4000-d100-00000000000b', '00000000-0000-4000-f000-000000000003'),
  ('00000000-0000-4000-d100-00000000000a', '00000000-0000-4000-f000-000000000005');
insert into public.brand_services (brand_id, service_key, status) values
  ('00000000-0000-4000-d100-00000000000a', 'influencer', 'active'),
  ('00000000-0000-4000-d100-00000000000b', 'smm', 'active');
insert into public.service_teasers (brand_id, service_key, headline, is_visible) values
  ('00000000-0000-4000-d100-00000000000a', 'ai_automation', '340 DMs last month', true),
  ('00000000-0000-4000-d100-00000000000a', 'shopify', 'hidden teaser', false),
  ('00000000-0000-4000-d100-00000000000b', 'ai_automation', 'B teaser', true);

insert into public.creators (id, user_id, code, city) values
  ('00000000-0000-4000-e100-00000000000a', '00000000-0000-4000-f000-000000000004', 'XX-00', 'Lahore');
insert into public.creator_private (creator_id, legal_name, rate_card) values
  ('00000000-0000-4000-e100-00000000000a', 'Creator P05', '{"reel": 20000}');
insert into public.creator_admin (creator_id, admin_notes, rating) values
  ('00000000-0000-4000-e100-00000000000a', 'judgement', 4);

insert into public.creator_applications (id, full_name, city, instagram_handle, niches, email) values
  ('00000000-0000-4000-b100-000000000001', 'Applicant', 'Karachi', 'applicant_ig', '{lawn}',
   'applicant@example.invalid');
insert into public.leads (id, name, company, city) values
  ('00000000-0000-4000-b100-000000000002', 'Lead person', 'Lead Co', 'Lahore');

select public.t_check(not exists (select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'creator_private'
    and column_name in ('admin_notes', 'rating')), 'admin_notes and rating left creator_private');
select public.t_check(exists (select 1 from information_schema.columns
  where table_schema = 'public' and table_name = 'creator_private' and column_name = 'rate_card'),
  'rate_card stays in creator_private');
select public.t_check((select count(*) = 7 from public.services), '7 services');

-- Anonymous visitor: services catalog only
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_check((select count(*) = 7 from public.services), 'anon reads the catalog');
select public.t_raises('select * from public.brand_services', '42501', 'anon cannot read brand_services');
select public.t_raises('select * from public.service_teasers', '42501', 'anon cannot read teasers');
select public.t_raises('select * from public.creator_admin', '42501', 'anon cannot read creator_admin');
select public.t_raises('select public.request_service_demo(''smm'')', '42501',
  'anon cannot request a demo');

set local role authenticated;

-- Creator: no creator_admin, own rate card readable but not editable, no demo requests
select public.t_as('00000000-0000-4000-f000-000000000004');
select public.t_check((select count(*) = 0 from public.creator_admin), 'creator reads no creator_admin');
select public.t_check(public.t_rows('update public.creator_admin set rating = 5') = 0,
  'creator cannot update creator_admin');
select public.t_raises('insert into public.creator_admin (creator_id, rating) values
  (''00000000-0000-4000-e100-00000000000a'', 5)', '42501', 'creator cannot insert creator_admin');
select public.t_check((select rate_card ->> 'reel' = '20000' from public.creator_private),
  'creator reads own rate card');
select public.t_raises('update public.creator_private set rate_card = ''{"reel": 99999}''', '42501',
  'creator cannot change own rate card');
select public.t_check((select count(*) = 0 from public.brand_services), 'creator reads no brand_services');
select public.t_raises('select public.request_service_demo(''smm'')', '42501',
  'creator cannot request a demo');
select public.t_raises('select public.admin_accept_application(''00000000-0000-4000-b100-000000000001'')',
  '42501', 'creator cannot accept applications');

-- Brand A member
select public.t_as('00000000-0000-4000-f000-000000000002');
select public.t_check((select count(*) = 1 from public.brand_services), 'brand A sees only its services');
select public.t_check((select count(*) = 0 from public.brand_services
  where brand_id = '00000000-0000-4000-d100-00000000000b'), 'brand A cannot see brand B services');
select public.t_check((select count(*) = 1 from public.service_teasers),
  'brand A sees only its visible teasers');
select public.t_check((select count(*) = 0 from public.service_teasers
  where brand_id = '00000000-0000-4000-d100-00000000000b'), 'brand A cannot see brand B teasers');
select public.t_check(public.t_rows('update public.brand_services set status = ''ended''') = 0,
  'brand cannot change its services');
select public.t_raises('insert into public.brand_services (brand_id, service_key) values
  (''00000000-0000-4000-d100-00000000000a'', ''smm'')', '42501', 'brand cannot activate services');
select public.t_raises('insert into public.service_teasers (brand_id, service_key) values
  (''00000000-0000-4000-d100-00000000000a'', ''smm'')', '42501', 'brand cannot write teasers');
select public.t_raises('insert into public.leads (brand_id, source, name) values
  (''00000000-0000-4000-d100-00000000000b'', ''locked_service'', ''x'')', '42501',
  'brand cannot insert leads directly (e.g. for brand B)');
select public.t_check(public.t_rows('update public.services set name = ''x''') = 0,
  'brand cannot edit the catalog');
select public.t_check(public.request_service_demo('ai_automation', 'Interested') is not null,
  'brand A requests a demo');
select public.t_raises('select public.request_service_demo(''ai_automation'', null)', '23505',
  'second request is "already requested"');
select public.t_raises('select public.request_service_demo(''influencer'', null)', '22023',
  'cannot request an active service');
select public.t_raises('select public.request_service_demo(''smm'', repeat(''x'', 1001))', '22023',
  'message is capped');
select public.t_raises('select public.admin_convert_lead_to_brand(''00000000-0000-4000-b100-000000000002'')',
  '42501', 'brand cannot convert leads');
select public.t_check((select count(*) = 0 from public.leads), 'brand still reads no leads');

-- Brand B can still request the same service for itself (brand A's request does not block B)
select public.t_as('00000000-0000-4000-f000-000000000003');
select public.t_check(public.request_service_demo('ai_automation') is not null,
  'brand B requests for its own brand');

-- Requested state: own brand's open leads only
select public.t_check(public.request_service_demo('ugc') is not null, 'brand B also requests ugc');
select public.t_as('00000000-0000-4000-f000-000000000002');
select public.t_check(
  (select array_agg(k) = array['ai_automation']::public.service_key[]
   from public.my_requested_services() as k),
  'brand A cannot see brand B requested services');
set local role postgres;
update public.leads set status = 'lost'
  where brand_id = '00000000-0000-4000-d100-00000000000a' and service_key = 'ai_automation';
set local role authenticated;
select public.t_check((select count(*) = 0 from public.my_requested_services()),
  'a won/lost lead is no longer requested');
set local role postgres;
update public.leads set status = 'new'
  where brand_id = '00000000-0000-4000-d100-00000000000a' and service_key = 'ai_automation';
set local role authenticated;

-- Suspended member of A
select public.t_as('00000000-0000-4000-f000-000000000005');
select public.t_raises('select public.request_service_demo(''smm'')', '42501',
  'suspended brand user cannot request a demo');

-- Admin
select public.t_as('00000000-0000-4000-f000-000000000001');
select public.t_check((select count(*) = 1 from public.creator_admin
  where creator_id = '00000000-0000-4000-e100-00000000000a'), 'admin reads creator_admin');
select public.t_check((select count(*) >= 3 from public.service_teasers), 'admin reads all teasers');
select public.t_check(public.t_rows('update public.brand_services set status = ''paused''
  where brand_id = ''00000000-0000-4000-d100-00000000000a''') = 1, 'admin pauses a service');
-- Activating a service wins that brand's open lead for it, and nothing else
insert into public.brand_services (brand_id, service_key, status) values
  ('00000000-0000-4000-d100-00000000000a', 'ai_automation', 'active');
select public.t_check((select status = 'won' from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000a' and service_key = 'ai_automation'),
  'activating (insert) wins the open lead');
select public.t_check((select count(*) = 2 from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000b' and status = 'new'),
  'other brands'' leads stay open');
insert into public.brand_services (brand_id, service_key, status) values
  ('00000000-0000-4000-d100-00000000000b', 'ugc', 'paused');
select public.t_check((select status = 'new' from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000b' and service_key = 'ugc'),
  'a paused service wins nothing');
update public.brand_services set status = 'active'
  where brand_id = '00000000-0000-4000-d100-00000000000b' and service_key = 'ugc';
select public.t_check((select status = 'won' from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000b' and service_key = 'ugc'),
  'activating (update) wins the open lead');
select public.t_check((select status = 'new' from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000b' and service_key = 'ai_automation'),
  'the same brand''s other services stay open');

select public.admin_convert_lead_to_brand('00000000-0000-4000-b100-000000000002');
select public.t_raises('select public.admin_convert_lead_to_brand(''00000000-0000-4000-b100-000000000002'')',
  '23505', 'a lead converts once');
select public.admin_accept_application('00000000-0000-4000-b100-000000000001');
select public.t_raises('select public.admin_accept_application(''00000000-0000-4000-b100-000000000001'')',
  '23505', 'an application is accepted once');

set local role postgres;
select public.t_check((select count(*) = 1 from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000a' and source = 'locked_service'
    and service_key = 'ai_automation'), 'exactly one lead for brand A');
select public.t_check((select count(*) = 2 from public.leads
  where brand_id = '00000000-0000-4000-d100-00000000000b' and source = 'locked_service'),
  'brand B leads are on brand B');
select public.t_check((select b.name = 'Lead Co' and b.status = 'lead'
  from public.leads l join public.brands b on b.id = l.brand_id
  where l.id = '00000000-0000-4000-b100-000000000002'), 'lead converted to brand and linked');
select public.t_check((select c.code like 'KR-%' and p.instagram_handle = 'applicant_ig'
    and p.legal_name = 'Applicant' and a.status = 'accepted' and c.user_id is null
  from public.creator_applications a
  join public.creators c on c.id = a.creator_id
  join public.creator_private p on p.creator_id = c.id
  where a.id = '00000000-0000-4000-b100-000000000001'), 'application accepted into creator, no login');
select public.t_check(not exists (select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'every public table has RLS on');

select 'all tests passed' as result;
rollback;
