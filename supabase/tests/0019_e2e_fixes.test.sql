-- Tests for 0019 (e2e fixes): media kit save without upsert, brand feedback kept on approve,
-- campaign creator posted when all deliverables are live (+ payout), original file names for admin
-- only (brand RPCs never return them).
-- Run:  npx supabase db query --remote -f supabase/tests/0019_e2e_fixes.test.sql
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

-- Users: 1 admin, 2 brand A member, 3 creator X.
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f919-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p19-test-' || n || '@example.invalid', 'x',
       case when n = 2 then '{"role": "brand"}' when n = 3 then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 3) as n;
update public.profiles set role = 'admin', status = 'active', full_name = 'Admin Person'
  where id = '00000000-0000-4000-f919-000000000001';
update public.profiles set status = 'active', full_name = 'Person ' || right(id::text, 1)
  where id in ('00000000-0000-4000-f919-000000000002', '00000000-0000-4000-f919-000000000003');

insert into public.brands (id, name) values ('00000000-0000-4000-d919-00000000000a', 'P19 Brand A');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d919-00000000000a', '00000000-0000-4000-f919-000000000002', 'owner');
insert into public.creators (id, user_id, code, city, status) values
  ('00000000-0000-4000-e919-0000000000c1', '00000000-0000-4000-f919-000000000003', 'XX-00',
   'Lahore', 'active');

insert into public.projects (id, brand_id, service_key, title, visible_to_brand) values
  ('00000000-0000-4000-a919-00000000000a', '00000000-0000-4000-d919-00000000000a', 'influencer',
   'P19 Campaign', true);
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status, visible_to_brand, creator_fee)
values ('00000000-0000-4000-b919-0000000000a1', '00000000-0000-4000-a919-00000000000a',
        '00000000-0000-4000-e919-0000000000c1', 'draft_submitted', true, 50000);
alter table public.campaign_creators enable trigger guard_campaign_creator;
insert into public.deliverables (id, project_id, campaign_creator_id, kind, title, status) values
  ('00000000-0000-4000-c919-0000000000d1', '00000000-0000-4000-a919-00000000000a',
   '00000000-0000-4000-b919-0000000000a1', 'reel', 'XX-00 · Reel', 'sent_to_brand');
insert into public.deliverable_files (deliverable_id, version, external_url, kind, file_name) values
  ('00000000-0000-4000-c919-0000000000d1', 1,
   'https://drive.google.com/file/d/abc/view', 'preview_watermarked', 'Ayesha-Khan-reel.mp4');

create temp table t_ids (label text primary key, id uuid) on commit drop;
grant all on t_ids to anon, authenticated;

-- #1 Media kit: update without creator_id, then insert; creator_id cannot be updated ---------------
set local role authenticated;
select public.t_as('00000000-0000-4000-f919-000000000003');
insert into public.media_kits (creator_id, enabled, headline)
  values ('00000000-0000-4000-e919-0000000000c1', false, 'Lawn and pret');
update public.media_kits set enabled = true, headline = 'Lawn, pret and skincare'
  where creator_id = '00000000-0000-4000-e919-0000000000c1';
select public.t_check((select enabled from public.media_kits) = true, 'creator turns the kit on');
select public.t_raises($$update public.media_kits set creator_id = creator_id$$, '42501',
  'creator_id is not updatable');
select public.t_check((select count(*) = 1 from public.public_media_kit(
  (select token from public.media_kits))), 'public kit served once on');
select public.t_check((select to_jsonb(k) - array['display_name', 'headline', 'contact_line', 'city',
  'niches', 'content_styles', 'platforms', 'tier', 'follower_range', 'engagement_rate',
  'audience_women_pct', 'audience_top_cities'] = '{}'::jsonb
  from public.public_media_kit((select token from public.media_kits)) k),
  'public kit returns kit fields only');

-- #5 Brand feedback kept when approving without text -----------------------------------------------
select public.t_as('00000000-0000-4000-f919-000000000002');
select public.brand_review_deliverable('00000000-0000-4000-c919-0000000000d1', 'changes_requested',
  'Make it brighter');
set local role postgres;
update public.deliverables set status = 'sent_to_brand'
  where id = '00000000-0000-4000-c919-0000000000d1';
set local role authenticated;
select public.t_as('00000000-0000-4000-f919-000000000002');
select public.brand_review_deliverable('00000000-0000-4000-c919-0000000000d1', 'approved_brand', null);
select public.t_check((select brand_feedback = 'Make it brighter' and status = 'approved_brand'
  from public.brand_deliverables('00000000-0000-4000-a919-00000000000a')),
  'approve without text keeps the brand''s feedback');

-- #7 Brand RPCs never return original file names (deliverables) -----------------------------------
select public.t_check((select position('Ayesha' in coalesce(files::text, '')) = 0
  and position('file_name' in coalesce(files::text, '')) = 0
  from public.brand_deliverables('00000000-0000-4000-a919-00000000000a')),
  'brand_deliverables: no original file names');

-- #6 Post link on a draft_submitted campaign creator → posted, payout exists ----------------------
select public.t_as('00000000-0000-4000-f919-000000000003');
select public.creator_add_post_link('00000000-0000-4000-c919-0000000000d1',
  'https://www.instagram.com/reel/abc123/');
set local role postgres;
select public.t_check((select status = 'posted' from public.campaign_creators
  where id = '00000000-0000-4000-b919-0000000000a1'), 'all live → campaign creator posted');
select public.t_check((select count(*) = 1 from public.payouts
  where campaign_creator_id = '00000000-0000-4000-b919-0000000000a1'), 'one payout exists');

-- #7 Messages: brand sends Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name ----
set local role authenticated;
select public.t_as('00000000-0000-4000-f919-000000000001');
insert into t_ids values
  ('brandA', public.admin_open_thread(p_brand => '00000000-0000-4000-d919-00000000000a')),
  ('file', gen_random_uuid());
set local role postgres;
insert into storage.objects (bucket_id, name, owner_id, metadata)
select 'message-files', b.id || '/' || f.id || '.pdf', '00000000-0000-4000-f919-000000000002',
       '{"mimetype": "application/pdf", "size": 1000}'::jsonb
from t_ids b, t_ids f where b.label = 'brandA' and f.label = 'file';

set local role authenticated;
select public.t_as('00000000-0000-4000-f919-000000000002');
insert into public.messages (thread_id, body, attachments)
select b.id, 'invoice attached',
       jsonb_build_array(jsonb_build_object('path', b.id || '/' || f.id || '.pdf',
                                            'name', 'Ayesha-Khan-invoice.pdf'))
from t_ids b, t_ids f where b.label = 'brandA' and f.label = 'file';

select public.t_check((select attachments -> 0 ->> 'name' = 'Document 1'
  from public.thread_messages_page((select id from t_ids where label = 'brandA'))),
  'brand sees Document 1');
select public.t_check((select position('Ayesha' in attachments::text) = 0
  from public.thread_messages_page((select id from t_ids where label = 'brandA'))),
  'brand thread page: no original name');
select public.t_check((select count(*) = 0 from public.message_file_names),
  'brand cannot read message_file_names');
select public.t_check((select position('Ayesha' in m::text) = 0 from public.messages m),
  'messages table holds no original name');

select public.t_as('00000000-0000-4000-f919-000000000001');
select public.t_check((select attachments -> 0 ->> 'name' = 'Ayesha-Khan-invoice.pdf'
  from public.thread_messages_page((select id from t_ids where label = 'brandA'))),
  'admin sees the original name');

select 'all tests passed' as result;
rollback;
