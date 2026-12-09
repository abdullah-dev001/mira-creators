-- Security tests for the brand + creator portals (P08/P09): creator tasks, draft uploads, post links,
-- brand isolation from drafts and creator Drive links, brand team, public media kit.
-- Run:  npx supabase db query --remote -f supabase/tests/0009_portals.test.sql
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
select ('00000000-0000-4000-f900-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p09-test-' || n || '@example.invalid', 'x',
       case when n in (2, 5) then '{"role": "brand"}' when n in (3, 4) then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f900-000000000001';
update public.profiles set status = 'active', full_name = 'Person ' || right(id::text, 1),
                           phone = '+92300999000' || right(id::text, 1)
  where id::text like '00000000-0000-4000-f900-00000000000_' and right(id::text, 1) <> '1';

insert into public.brands (id, name) values
  ('00000000-0000-4000-d900-00000000000a', 'P09 Secret Brand A'),
  ('00000000-0000-4000-d900-00000000000b', 'P09 Secret Brand B');
insert into public.brand_members (brand_id, user_id, member_role) values
  ('00000000-0000-4000-d900-00000000000a', '00000000-0000-4000-f900-000000000002', 'owner'),
  ('00000000-0000-4000-d900-00000000000b', '00000000-0000-4000-f900-000000000005', 'owner');

insert into public.creators (id, user_id, code, city, niches, content_styles, platforms, tier,
                             follower_range, engagement_rate, audience_women_pct, status) values
  ('00000000-0000-4000-e900-0000000000c1', '00000000-0000-4000-f900-000000000003', 'XX-00',
   'Lahore', '{lawn}', '{try-on}', '{instagram}', 'micro', '25k–40k', 4.8, 82, 'active'),
  ('00000000-0000-4000-e900-0000000000c2', '00000000-0000-4000-f900-000000000004', 'XX-00',
   'Karachi', '{pret}', '{}', '{tiktok}', 'micro', '55k–70k', 4.1, 77, 'active');
insert into public.creator_private (creator_id, legal_name, instagram_handle, phone, email) values
  ('00000000-0000-4000-e900-0000000000c1', 'Secret Legal Name', 'secret_handle_c1',
   '+923001112223', 'c1@private.invalid');

insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a900-00000000000a', '00000000-0000-4000-d900-00000000000a', 'influencer',
   'P09 Secret Campaign', '{"product": "Lawn"}');

-- Two contracted creators on the same project (statuses set directly for the test).
alter table public.campaign_creators disable trigger guard_campaign_creator;
insert into public.campaign_creators (id, project_id, creator_id, status, creator_fee,
                                      deliverables_summary, notes_internal) values
  ('00000000-0000-4000-b900-0000000000a1', '00000000-0000-4000-a900-00000000000a',
   '00000000-0000-4000-e900-0000000000c1', 'contracted', 20000, '1 reel + 1 post', 'cc secret'),
  ('00000000-0000-4000-b900-0000000000a2', '00000000-0000-4000-a900-00000000000a',
   '00000000-0000-4000-e900-0000000000c2', 'contracted', 30000, '1 reel', null);
alter table public.campaign_creators enable trigger guard_campaign_creator;

-- Test scratch: the generated code of creator A, and media kit tokens.
create temp table t_code on commit drop as
  select code from public.creators where id = '00000000-0000-4000-e900-0000000000c1';
create temp table t_kit (label text, token text) on commit drop;
grant all on t_code, t_kit to anon, authenticated;

-- A1 waiting for a draft, A2 approved by the brand, A3 approved with a link the brand must not see
-- yet, B1 creator B's.
insert into public.deliverables (id, project_id, campaign_creator_id, kind, title, status,
                                 internal_feedback, creator_feedback, published_url) values
  ('00000000-0000-4000-c900-0000000000a1', '00000000-0000-4000-a900-00000000000a',
   '00000000-0000-4000-b900-0000000000a1', 'reel', 'Reel', 'pending', 'internal secret',
   'Show the fabric up close', null),
  ('00000000-0000-4000-c900-0000000000a2', '00000000-0000-4000-a900-00000000000a',
   '00000000-0000-4000-b900-0000000000a1', 'post', 'Post', 'approved_brand', null, null, null),
  ('00000000-0000-4000-c900-0000000000a3', '00000000-0000-4000-a900-00000000000a',
   '00000000-0000-4000-b900-0000000000a1', 'post', 'Post 2', 'approved_brand', null, null,
   'https://www.instagram.com/p/notliveyet/'),
  ('00000000-0000-4000-c900-0000000000b1', '00000000-0000-4000-a900-00000000000a',
   '00000000-0000-4000-b900-0000000000a2', 'reel', 'Reel', 'pending', null, null, null);

-- Anonymous -------------------------------------------------------------------------------------

set local role anon;
select public.t_raises('select * from public.my_tasks()', '42501', 'anon cannot list tasks');
select public.t_raises('select * from public.media_kits', '42501', 'anon cannot read media_kits');
select public.t_raises('select public.rotate_media_kit_token()', '42501', 'anon cannot rotate');

-- Creator A: own tasks only, drafts, uploads ------------------------------------------------------

set local role authenticated;
select public.t_as('00000000-0000-4000-f900-000000000003');

select public.t_check((select count(*) = 3 from public.my_tasks()), 'creator A sees 3 tasks');
select public.t_check((select count(*) = 0 from public.my_tasks()
  where cc_id = '00000000-0000-4000-b900-0000000000a2'), 'creator A never sees creator B tasks');
select public.t_check((select count(*) = 0
  from public.my_tasks('00000000-0000-4000-b900-0000000000a2')), 'creator A: B campaign empty');
select public.t_check((select count(*) = 0 from public.deliverables), 'no direct deliverables read');
select public.t_check((select count(*) = 0 from public.deliverable_files), 'no direct files read');
select public.t_check((select count(*) = 0 from public.campaign_creators where notes_internal
  is not null), 'no notes_internal');
select public.t_check((select creator_feedback = 'Show the fabric up close'
  and row_to_json(t)::text not like '%internal secret%'
  from public.my_tasks() t where id = '00000000-0000-4000-c900-0000000000a1'),
  'creator sees creator_feedback, never internal_feedback');
select public.t_check((select can_upload and not can_post from public.my_tasks()
  where id = '00000000-0000-4000-c900-0000000000a1'), 'A1 open for drafts');

-- Upload: own waiting deliverable yes; creator B's or an approved one no.
insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('deliverables', '00000000-0000-4000-a900-00000000000a/00000000-0000-4000-c900-0000000000a1/'
   || '1-00000000-0000-4000-9900-000000000001.jpg', '00000000-0000-4000-f900-000000000003',
   '{"mimetype": "image/jpeg", "size": 2048}');
select public.t_raises('insert into storage.objects (bucket_id, name, owner_id) values
  (''deliverables'', ''00000000-0000-4000-a900-00000000000a/00000000-0000-4000-c900-0000000000b1/1-00000000-0000-4000-9900-000000000002.jpg'',
   ''00000000-0000-4000-f900-000000000003'')', '42501', 'creator A cannot upload to B deliverable');
select public.t_raises('insert into storage.objects (bucket_id, name, owner_id) values
  (''deliverables'', ''00000000-0000-4000-a900-00000000000a/00000000-0000-4000-c900-0000000000a2/1-00000000-0000-4000-9900-000000000003.jpg'',
   ''00000000-0000-4000-f900-000000000003'')', '42501', 'no upload to an approved deliverable');
select public.t_raises('insert into storage.objects (bucket_id, name, owner_id) values
  (''creator-samples'', ''00000000-0000-4000-b900-0000000000a1/00000000-0000-4000-9900-000000000004.webp'',
   ''00000000-0000-4000-f900-000000000003'')', '42501', 'creator cannot upload samples');

select public.t_raises($$select public.creator_submit_draft('00000000-0000-4000-c900-0000000000b1',
  null, 'https://drive.google.com/file/d/abc/view')$$, '42501', 'creator A cannot submit for B');
select public.t_raises($$select public.creator_submit_draft('00000000-0000-4000-c900-0000000000a1',
  null, 'https://evil.example.com/x')$$, '23514', 'only Drive links');
select public.t_raises($$select public.creator_submit_draft('00000000-0000-4000-c900-0000000000a1',
  '00000000-0000-4000-a900-00000000000a/00000000-0000-4000-c900-0000000000a1/1-00000000-0000-4000-9900-000000000009.jpg')$$,
  '22023', 'file must be uploaded first');

select public.t_check(public.creator_submit_draft('00000000-0000-4000-c900-0000000000a1',
  '00000000-0000-4000-a900-00000000000a/00000000-0000-4000-c900-0000000000a1/1-00000000-0000-4000-9900-000000000001.jpg',
  null, 'first cut') = 1, 'creator A submits v1 (file)');
select public.t_check(public.creator_submit_draft('00000000-0000-4000-c900-0000000000a1', null,
  'https://drive.google.com/file/d/CREATORDRIVEID/view') = 2, 'creator A submits v2 (Drive)');
select public.t_check((select status = 'submitted' and jsonb_array_length(files) = 2
  from public.my_tasks() where id = '00000000-0000-4000-c900-0000000000a1'),
  'A1 submitted with 2 versions');
select public.t_check((select count(*) = 1 from storage.objects where bucket_id = 'deliverables'
  and name like '00000000-0000-4000-a900-%'), 'creator A reads own draft object');

-- Post links: approved only, social links only.
select public.t_raises($$select public.creator_add_post_link('00000000-0000-4000-c900-0000000000a1',
  'https://www.instagram.com/p/abc/')$$, '42501', 'no post link before approval');
select public.t_raises($$select public.creator_add_post_link('00000000-0000-4000-c900-0000000000a2',
  'https://evil.example.com/instagram.com')$$, '22023', 'post link must be a social link');
select public.t_raises($$select public.creator_add_post_link('00000000-0000-4000-c900-0000000000a2',
  'https://instagram.com.evil.io/p/x')$$, '22023', 'look-alike domain refused');
select public.t_check(public.creator_add_post_link('00000000-0000-4000-c900-0000000000a2',
  'https://www.instagram.com/p/LIVEPOST/') is not null, 'creator A adds post link');

-- Media kit: never the creator code in free text, own row only, token never written by the client.
select public.t_raises(format($$insert into public.media_kits (creator_id, headline)
  values ('00000000-0000-4000-e900-0000000000c1', 'Hi, I am %s')$$, (select code from t_code)),
  '22023', 'kit headline cannot contain the creator code');
select public.t_raises(format($$insert into public.media_kits (creator_id, display_name)
  values ('00000000-0000-4000-e900-0000000000c1', '%s')$$,
  replace(lower((select code from t_code)), '-', ' ')), '22023',
  'kit name cannot contain the code written differently');
select public.t_raises($$insert into public.media_kits (creator_id, contact_line)
  values ('00000000-0000-4000-e900-0000000000c1', 'ask for KR-04')$$, '22023',
  'kit text cannot contain any code-shaped value');
select public.t_check((select upload_folder is null from public.my_tasks()
  where id = '00000000-0000-4000-c900-0000000000a2'), 'no upload folder once approved');
insert into public.media_kits (creator_id, enabled, display_name, headline, show_city)
values ('00000000-0000-4000-e900-0000000000c1', true, 'Ayesha', 'Lawn and try-on reels', false);
select public.t_raises($$insert into public.media_kits (creator_id, enabled)
  values ('00000000-0000-4000-e900-0000000000c2', true)$$, '42501', 'no kit for another creator');
select public.t_raises($$update public.media_kits set token = repeat('a', 48)$$, '42501',
  'token cannot be set by the client');
select public.t_raises($$update public.creators set code = 'ZZ-99'
  where id = '00000000-0000-4000-e900-0000000000c1'$$, '42501', 'creator cannot change code');
select public.t_raises($$update public.creator_private set instagram_handle = 'x'
  where creator_id = '00000000-0000-4000-e900-0000000000c1'$$, '42501',
  'P04 rule: handles stay admin-only');
insert into t_kit select 'old', token from public.media_kits;
select public.t_check(public.rotate_media_kit_token() <> (select token from t_kit
  where label = 'old'), 'rotate gives a new token');
insert into t_kit select 'new', token from public.media_kits;

-- Creator B -------------------------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f900-000000000004');
select public.t_check((select count(*) = 1 from public.my_tasks()), 'creator B sees only B1');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'deliverables'),
  'creator B cannot read creator A files');
select public.t_check((select count(*) = 0 from public.media_kits), 'creator B cannot read A kit');
select public.t_raises($$select public.creator_submit_draft('00000000-0000-4000-c900-0000000000a1',
  null, 'https://drive.google.com/file/d/x/view')$$, '42501', 'creator B cannot submit for A');
select public.t_raises($$select public.creator_add_post_link('00000000-0000-4000-c900-0000000000a2',
  'https://www.instagram.com/p/x/')$$, '42501', 'creator B cannot add A post link');
select public.t_check((select count(*) = 0 from public.brand_team()), 'creator has no brand team');

-- Admin sends A1 to the brand with a Mira-owned preview link ------------------------------------

select public.t_as('00000000-0000-4000-f900-000000000001');
select public.t_check((select count(*) = 2 from public.deliverable_files
  where deliverable_id = '00000000-0000-4000-c900-0000000000a1' and kind = 'draft'),
  'admin sees creator drafts');
insert into public.deliverable_files (deliverable_id, version, external_url, kind)
values ('00000000-0000-4000-c900-0000000000a1', 3,
        'https://drive.google.com/file/d/MIRAPREVIEWID/view', 'preview_watermarked');
update public.deliverables set status = 'sent_to_brand'
  where id = '00000000-0000-4000-c900-0000000000a1';

-- Brand A ---------------------------------------------------------------------------------------

select public.t_as('00000000-0000-4000-f900-000000000002');
select public.t_check((select count(*) = 3 from public.brand_deliverables()), 'brand sees 3');
select public.t_check((select files::text not like '%CREATORDRIVEID%'
  and files::text not like '%"draft"%' and files::text like '%MIRAPREVIEWID%'
  from public.brand_deliverables() where id = '00000000-0000-4000-c900-0000000000a1'),
  'brand never gets creator drafts or creator Drive links');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'deliverables'),
  'brand cannot read the creator draft object');
select public.t_check((select count(*) = 0 from public.deliverable_files), 'brand: no files table');
select public.t_check((select published_url = 'https://www.instagram.com/p/LIVEPOST/'
  from public.brand_deliverables() where id = '00000000-0000-4000-c900-0000000000a2'),
  'brand sees the post link once live');
select public.t_check((select published_url is null
  from public.brand_deliverables() where id = '00000000-0000-4000-c900-0000000000a3'),
  'brand does not see a link before the post is live');
select public.t_check((select count(*) = 0 from public.my_tasks()), 'brand gets no creator tasks');
select public.t_raises($$select public.creator_submit_draft('00000000-0000-4000-c900-0000000000a1',
  null, 'https://drive.google.com/file/d/x/view')$$, '42501', 'brand cannot submit drafts');
select public.t_raises($$select public.creator_add_post_link('00000000-0000-4000-c900-0000000000a2',
  'https://www.instagram.com/p/x/')$$, '42501', 'brand cannot add post links');
select public.t_check((select count(*) = 0 from public.media_kits), 'brand cannot read kits');
select public.t_check((select count(*) = 1 and bool_and(member_role = 'owner' and is_me)
  from public.brand_team()), 'brand team: own brand only');
select public.t_check((select string_agg(row_to_json(t)::text, '') not like '%+92300%'
  from public.brand_team() t), 'brand team has no phone numbers');

-- Brand B sees nothing of brand A.
select public.t_as('00000000-0000-4000-f900-000000000005');
select public.t_check((select count(*) = 0 from public.brand_deliverables()), 'brand B: nothing');
select public.t_check((select count(*) = 1 from public.brand_team()), 'brand B: own team only');

-- Public media kit (anon) -------------------------------------------------------------------------

set local role anon;
select public.t_check((select count(*) = 0 from public.public_media_kit((select token from t_kit
  where label = 'old'))), 'old token stops working');
select public.t_check((select count(*) = 1 from public.public_media_kit((select token from t_kit
  where label = 'new'))), 'new token works');
select public.t_check((select count(*) = 0 from public.public_media_kit('not-a-token')),
  'bad token: nothing');
select public.t_check((select count(*) = 0 from public.public_media_kit(repeat('0', 48))),
  'unknown token: nothing');

-- Only kit fields: the exact column list, and no identifying value anywhere in the row.
select public.t_check((select array_agg(k order by k) = array['audience_top_cities',
  'audience_women_pct', 'city', 'contact_line', 'content_styles', 'display_name',
  'engagement_rate', 'follower_range', 'headline', 'niches', 'platforms', 'tier']
  from public.public_media_kit((select token from t_kit where label = 'new')) r,
       jsonb_object_keys(to_jsonb(r)) k), 'public kit returns kit fields only');
select public.t_check((
  select to_jsonb(r)::text not like '%' || c.code || '%'
     and to_jsonb(r)::text not like '%e900%'
     and to_jsonb(r)::text not like '%f900%'
     and to_jsonb(r)::text not like '%P09 Secret%'
     and to_jsonb(r)::text not like '%secret_handle%'
     and to_jsonb(r)::text not like '%Secret Legal%'
     and to_jsonb(r)::text not like '%+92300%'
     and to_jsonb(r)::text not like '%private.invalid%'
     and to_jsonb(r)::text not like '%20000%'
  from public.public_media_kit((select token from t_kit where label = 'new')) r
  cross join t_code c), 'public kit: no code, ids, campaign, brand, contact');
select public.t_check((select city is null and display_name = 'Ayesha' and tier = 'micro'
  from public.public_media_kit((select token from t_kit where label = 'new'))),
  'hidden fields stay hidden');

-- A disabled kit shows nothing.
set local role postgres;
update public.media_kits set enabled = false
  where creator_id = '00000000-0000-4000-e900-0000000000c1';
set local role anon;
select public.t_check((select count(*) = 0 from public.public_media_kit((select token from t_kit
  where label = 'new'))), 'disabled kit: nothing');

select 'all tests passed' as result;
rollback;
