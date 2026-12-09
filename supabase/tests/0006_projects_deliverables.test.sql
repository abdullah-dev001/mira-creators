-- Security tests for projects, stage history, deliverables, deliverable_files, storage buckets and
-- the brand RPCs (P06).
-- Run:  npx supabase db query --remote -f supabase/tests/0006_projects_deliverables.test.sql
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

-- Users: 1 admin, 2 member of brand A, 3 member of brand B, 4 creator
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f600-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p06-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' else '{}' end::jsonb
from generate_series(1, 4) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f600-000000000001';
update public.profiles set status = 'active'
  where id in ('00000000-0000-4000-f600-000000000002', '00000000-0000-4000-f600-000000000003',
               '00000000-0000-4000-f600-000000000004');

insert into public.brands (id, name) values
  ('00000000-0000-4000-d600-00000000000a', 'P06 brand A'),
  ('00000000-0000-4000-d600-00000000000b', 'P06 brand B');
insert into public.brand_members (brand_id, user_id) values
  ('00000000-0000-4000-d600-00000000000a', '00000000-0000-4000-f600-000000000002'),
  ('00000000-0000-4000-d600-00000000000b', '00000000-0000-4000-f600-000000000003');
insert into public.creators (id, user_id, code, city) values
  ('00000000-0000-4000-e600-00000000000a', '00000000-0000-4000-f600-000000000004', 'XX-06', 'Lahore');

-- Projects: PA (A), PH (A, hidden from brand), PB (B)
insert into public.projects (id, brand_id, service_key, title, budget_creator_fees, internal_notes,
                             visible_to_brand) values
  ('00000000-0000-4000-a600-00000000000a', '00000000-0000-4000-d600-00000000000a', 'influencer',
   'P06 Summer Lawn', 100000, 'secret note', true),
  ('00000000-0000-4000-a600-00000000000c', '00000000-0000-4000-d600-00000000000a', 'ugc',
   'P06 Hidden', null, null, false),
  ('00000000-0000-4000-a600-00000000000b', '00000000-0000-4000-d600-00000000000b', 'smm',
   'P06 Brand B', 50000, 'b secret', true);

-- Deliverables: DA1 sent (A), DA2 pending (A), DB1 sent (B)
insert into public.deliverables (id, project_id, title, status, internal_feedback) values
  ('00000000-0000-4000-c600-0000000000a1', '00000000-0000-4000-a600-00000000000a', 'Reel 1',
   'sent_to_brand', 'internal only'),
  ('00000000-0000-4000-c600-0000000000a2', '00000000-0000-4000-a600-00000000000a', 'Reel 2',
   'pending', null),
  ('00000000-0000-4000-c600-0000000000b1', '00000000-0000-4000-a600-00000000000b', 'Post 1',
   'sent_to_brand', null);

-- Stored objects (as if uploaded) and their file rows
insert into storage.objects (bucket_id, name, metadata) values
  ('deliverables', '00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/1-00000000-0000-4000-9600-000000000001.png',
   '{"mimetype": "image/png", "size": 2048}'),
  ('deliverables', '00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/1-00000000-0000-4000-9600-000000000002.png',
   '{"mimetype": "image/png", "size": 2048}'),
  ('deliverables', '00000000-0000-4000-a600-00000000000b/00000000-0000-4000-c600-0000000000b1/1-00000000-0000-4000-9600-000000000003.png',
   '{"mimetype": "image/png", "size": 2048}'),
  ('deliverables', '00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/2-00000000-0000-4000-9600-000000000004.png',
   '{"mimetype": "video/mp4", "size": 2048}');
insert into public.deliverable_files (deliverable_id, version, kind, storage_path, file_name) values
  ('00000000-0000-4000-c600-0000000000a1', 1, 'preview_watermarked',
   '00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/1-00000000-0000-4000-9600-000000000001.png',
   'reel.png'),
  ('00000000-0000-4000-c600-0000000000a1', 1, 'draft',
   '00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/1-00000000-0000-4000-9600-000000000002.png',
   'reel-raw.png'),
  ('00000000-0000-4000-c600-0000000000b1', 1, 'preview_watermarked',
   '00000000-0000-4000-a600-00000000000b/00000000-0000-4000-c600-0000000000b1/1-00000000-0000-4000-9600-000000000003.png',
   'post.png');
insert into public.deliverable_files (deliverable_id, version, kind, external_url) values
  ('00000000-0000-4000-c600-0000000000a1', 1, 'draft',
   'https://drive.google.com/file/d/creatorOwnDrive/view');

-- Setup checks
select public.t_check((select stage = 'brief' and slug = 'p06-summer-lawn' from public.projects
  where id = '00000000-0000-4000-a600-00000000000a'), 'default stage + slug');
select public.t_check((select count(*) = 3 from public.project_stage_history h
  join public.projects p on p.id = h.project_id where p.title like 'P06 %'), 'stage history on insert');
select public.t_check((select current_version = 1 from public.deliverables
  where id = '00000000-0000-4000-c600-0000000000a1'), 'version bumped');
select public.t_check((select size_bytes = 2048 and mime = 'image/png' from public.deliverable_files
  where file_name = 'reel.png'), 'type and size come from the stored object');
select public.t_check((select public = false from storage.buckets where id = 'deliverables')
  and (select public = false from storage.buckets where id = 'creator-samples'), 'buckets private');
select public.t_check((select file_size_limit = 10485760 and not ('video/mp4' = any (allowed_mime_types))
  from storage.buckets where id = 'deliverables'), 'bucket: 10 MB, no video');

-- Anonymous visitor: nothing
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_raises('select * from public.projects', '42501', 'anon cannot read projects');
select public.t_raises('select * from public.project_stage_history', '42501', 'anon: no history');
select public.t_raises('select * from public.deliverables', '42501', 'anon cannot read deliverables');
select public.t_raises('select * from public.deliverable_files', '42501', 'anon cannot read files');
select public.t_check((select count(*) = 0 from storage.objects
  where bucket_id in ('deliverables', 'creator-samples')), 'anon reads no storage objects');
select public.t_raises('select * from public.brand_deliverables()', '42501', 'anon: no brand RPC');
select public.t_raises('select public.project_stages(''smm'')', '42501', 'anon: no stages RPC');

set local role authenticated;

-- Creator: nothing from P06
select public.t_as('00000000-0000-4000-f600-000000000004');
select public.t_check((select count(*) = 0 from public.projects), 'creator reads no projects');
select public.t_check((select count(*) = 0 from public.project_stage_history), 'creator: no history');
select public.t_check((select count(*) = 0 from public.deliverables), 'creator reads no deliverables');
select public.t_check((select count(*) = 0 from public.deliverable_files), 'creator reads no files');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'deliverables'),
  'creator reads no deliverable objects');
select public.t_check((select count(*) = 0 from public.brand_deliverables()), 'creator: brand RPC empty');
select public.t_raises('select public.brand_review_deliverable(''00000000-0000-4000-c600-0000000000a1'',
  ''approved_brand'')', '42501', 'creator cannot review');

-- Brand A member
select public.t_as('00000000-0000-4000-f600-000000000002');
select public.t_check((select count(*) = 1 from public.projects), 'brand A sees only its visible project');
select public.t_check((select count(*) = 0 from public.projects
  where brand_id = '00000000-0000-4000-d600-00000000000b'), 'brand A cannot see brand B projects');
select public.t_raises('select budget_creator_fees from public.projects', '42501',
  'brand cannot read creator fee budget');
select public.t_raises('select internal_notes from public.projects', '42501',
  'brand cannot read internal notes');
select public.t_raises('select agency_fee_pct from public.projects', '42501',
  'brand cannot read agency fee');
select public.t_raises('select * from public.admin_project_internal(''00000000-0000-4000-a600-00000000000a'')',
  '42501', 'brand cannot call admin_project_internal');
select public.t_check((select count(*) = 0 from public.deliverables), 'brand reads no deliverables table');
select public.t_check((select count(*) = 0 from public.deliverable_files), 'brand reads no files table');
select public.t_check((select count(*) = 1 from public.brand_deliverables()),
  'brand A gets only its sent deliverable');
select public.t_check((select count(*) = 0 from public.brand_deliverables(
  '00000000-0000-4000-a600-00000000000b')), 'brand A gets nothing for brand B project');
select public.t_check((select jsonb_array_length(files) = 1
  and files -> 0 ->> 'kind' = 'preview_watermarked'
  and files::text not like '%drive.google.com%' from public.brand_deliverables()),
  'brand gets only the preview file, never the creator Drive link');
select public.t_check((select files::text not like '%file_name%' and files::text not like '%reel.png%'
  from public.brand_deliverables()), 'brand never receives original file names');
select public.t_check((select count(*) = 1 from storage.objects where bucket_id = 'deliverables'),
  'brand A reads only its preview object');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'deliverables'
  and name like '00000000-0000-4000-a600-00000000000b/%'), 'brand A cannot read brand B objects');
select public.t_raises('insert into storage.objects (bucket_id, name) values (''deliverables'',
  ''00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/3-00000000-0000-4000-9600-000000000009.png'')',
  '42501', 'brand cannot upload');
select public.t_raises('insert into public.projects (brand_id, service_key, title) values
  (''00000000-0000-4000-d600-00000000000a'', ''smm'', ''x'')', '42501', 'brand cannot create projects');
select public.t_check(public.t_rows('update public.projects set stage = ''closed''') = 0,
  'brand cannot move stages');
select public.t_check(public.t_rows('update public.deliverables set status = ''approved_brand''') = 0,
  'brand cannot update deliverables directly');
select public.t_raises('select public.brand_review_deliverable(''00000000-0000-4000-c600-0000000000b1'',
  ''approved_brand'')', '42501', 'brand A cannot review brand B deliverable');
select public.t_raises('select public.brand_review_deliverable(''00000000-0000-4000-c600-0000000000a2'',
  ''approved_brand'')', '42501', 'brand cannot review a deliverable not sent');
select public.t_raises('select public.brand_review_deliverable(''00000000-0000-4000-c600-0000000000a1'',
  ''changes_requested'')', '22023', 'changes need feedback');
select public.t_raises('select public.brand_review_deliverable(''00000000-0000-4000-c600-0000000000a1'',
  ''published'')', '22023', 'brand cannot set any status');
select public.t_check(public.brand_review_deliverable('00000000-0000-4000-c600-0000000000a1',
  'approved_brand', 'Looks great') = 'approved_brand', 'brand A approves its deliverable');
select public.t_raises('select public.brand_review_deliverable(''00000000-0000-4000-c600-0000000000a1'',
  ''changes_requested'', ''x'')', '42501', 'already reviewed');

-- Brand B member
select public.t_as('00000000-0000-4000-f600-000000000003');
select public.t_check((select count(*) = 1 from public.projects
  where id = '00000000-0000-4000-a600-00000000000b'), 'brand B sees its project');
select public.t_check((select count(*) = 0 from public.projects
  where brand_id = '00000000-0000-4000-d600-00000000000a'), 'brand B cannot see brand A projects');
select public.t_check((select count(*) = 1 from storage.objects where bucket_id = 'deliverables'),
  'brand B reads only its own object');
select public.t_check((select count(*) = 1 from public.brand_deliverables()), 'brand B: one deliverable');

-- Admin
select public.t_as('00000000-0000-4000-f600-000000000001');
select public.t_check((select status = 'approved_brand' and brand_feedback = 'Looks great'
  from public.deliverables where id = '00000000-0000-4000-c600-0000000000a1'), 'admin sees the decision');
select public.t_check((select count(*) = 4 from storage.objects where bucket_id = 'deliverables'
  and name like '00000000-0000-4000-a600-%'), 'admin reads every object');
select public.t_check((select internal_notes = 'secret note' from public.admin_project_internal(
  '00000000-0000-4000-a600-00000000000a')), 'admin reads internal fields');
select public.t_check(array_length(public.project_stages('smm'), 1) = 6, 'smm has 6 stages');
select public.t_check(public.t_rows('update public.projects set stage = ''proposal''
  where id = ''00000000-0000-4000-a600-00000000000a''') = 1, 'admin moves a stage');
select public.t_check((select count(*) = 2 and bool_or(changed_by = '00000000-0000-4000-f600-000000000001')
  from public.project_stage_history where project_id = '00000000-0000-4000-a600-00000000000a'),
  'stage change logged with who');
select public.t_raises('update public.projects set stage = ''scripting''
  where id = ''00000000-0000-4000-a600-00000000000a''', '22023', 'stage must belong to the service');
select public.t_raises('insert into public.projects (brand_id, service_key, title, stage) values
  (''00000000-0000-4000-d600-00000000000a'', ''web_dev'', ''x'', ''live'')', '22023', 'bad stage on insert');
select public.t_raises('insert into public.deliverable_files (deliverable_id, external_url) values
  (''00000000-0000-4000-c600-0000000000a2'', ''http://drive.google.com/file/d/x/view'')', '23514',
  'http link rejected');
select public.t_raises('insert into public.deliverable_files (deliverable_id, external_url) values
  (''00000000-0000-4000-c600-0000000000a2'', ''https://www.youtube.com/watch?v=x'')', '23514',
  'non-Drive link rejected');
select public.t_raises('insert into public.deliverable_files (deliverable_id, external_url) values
  (''00000000-0000-4000-c600-0000000000a2'', ''https://drive.google.com.evil.io/x'')', '23514',
  'look-alike Drive host rejected');
select public.t_raises('insert into public.deliverable_files (deliverable_id, external_url) values
  (''00000000-0000-4000-c600-0000000000a2'', ''https://drive.google.com/x"><script>'')', '23514',
  'link with markup rejected');
select public.t_raises('insert into public.deliverable_files (deliverable_id, storage_path) values
  (''00000000-0000-4000-c600-0000000000a2'',
   ''00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/1-00000000-0000-4000-9600-000000000001.png'')',
  '22023', 'file path must be in its own deliverable folder');
select public.t_raises('insert into public.deliverable_files (deliverable_id, version, storage_path) values
  (''00000000-0000-4000-c600-0000000000a1'', 2,
   ''00000000-0000-4000-a600-00000000000a/00000000-0000-4000-c600-0000000000a1/2-00000000-0000-4000-9600-000000000004.png'')',
  '22023', 'stored type must match the extension (video renamed .png)');
select public.t_raises('insert into public.deliverable_files (deliverable_id, file_name, external_url) values
  (''00000000-0000-4000-c600-0000000000a2'', ''../etc/passwd'', ''https://drive.google.com/file/d/x/view'')',
  '23514', 'unsafe file name rejected');
select public.t_raises('insert into storage.objects (bucket_id, name) values (''deliverables'',
  ''00000000-0000-4000-a600-00000000000b/00000000-0000-4000-c600-0000000000a1/1-00000000-0000-4000-9600-000000000009.png'')',
  '42501', 'upload path must match project + deliverable');
select public.t_check(not exists (select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'every public table has RLS on');

select 'all tests passed' as result;
rollback;
