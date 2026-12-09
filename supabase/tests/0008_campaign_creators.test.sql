-- Security tests for the influencer campaign flow (P07): anonymized shortlist, decisions, invites,
-- status guard, dispute log, samples storage.
-- Run:  npx supabase db query --remote -f supabase/tests/0008_campaign_creators.test.sql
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

-- The error text a statement raises (null when it succeeds).
create function public.t_error(stmt text) returns text language plpgsql as $$
begin
  execute stmt;
  return null;
exception when others then
  return sqlerrm;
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

-- Users: 1 admin, 2 brand A member, 3 brand B member, 4 creator C1, 5 creator C2
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_user_meta_data)
select ('00000000-0000-4000-f800-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000',
       'authenticated', 'authenticated', 'p08-test-' || n || '@example.invalid', 'x',
       case when n in (2, 3) then '{"role": "brand"}' when n in (4, 5) then '{"role": "creator"}'
            else '{}' end::jsonb
from generate_series(1, 5) as n;
update public.profiles set role = 'admin', status = 'active'
  where id = '00000000-0000-4000-f800-000000000001';
update public.profiles set status = 'active', full_name = 'Staff ' || right(id::text, 1),
                           phone = '+92300000000' || right(id::text, 1)
  where id in ('00000000-0000-4000-f800-000000000002', '00000000-0000-4000-f800-000000000003',
               '00000000-0000-4000-f800-000000000004', '00000000-0000-4000-f800-000000000005');

insert into public.brands (id, name, notes_internal) values
  ('00000000-0000-4000-d800-00000000000a', 'P08 brand A', 'brand A secret'),
  ('00000000-0000-4000-d800-00000000000b', 'P08 brand B', 'brand B secret');
insert into public.brand_members (brand_id, user_id) values
  ('00000000-0000-4000-d800-00000000000a', '00000000-0000-4000-f800-000000000002'),
  ('00000000-0000-4000-d800-00000000000b', '00000000-0000-4000-f800-000000000003');

-- Creators: C1 (login 4), C2 (login 5), C3 (no login), CX (blocked)
insert into public.creators (id, user_id, code, city, niches, tier, follower_range, engagement_rate,
                             audience_women_pct, status) values
  ('00000000-0000-4000-e800-0000000000c1', '00000000-0000-4000-f800-000000000004', 'XX-00',
   'Lahore', '{lawn}', 'micro', '25k–40k', 4.8, 82, 'active'),
  ('00000000-0000-4000-e800-0000000000c2', '00000000-0000-4000-f800-000000000005', 'XX-00',
   'Karachi', '{pret}', 'micro', '55k–70k', 4.1, 77, 'active'),
  ('00000000-0000-4000-e800-0000000000c3', null, 'XX-00', 'Islamabad', '{grwm}', 'nano',
   '18k–25k', 7.2, 88, 'active'),
  ('00000000-0000-4000-e800-0000000000c9', null, 'XX-00', 'Lahore', '{}', null, null, null, null,
   'blocked');
insert into public.creator_private (creator_id, legal_name, instagram_handle, phone, email,
                                    followers_exact) values
  ('00000000-0000-4000-e800-0000000000c1', 'Secret Legal Name', 'secret_handle_c1', '+923001112223',
   'c1@private.invalid', '{"instagram": 31234}');

-- Projects: PA (brand A, influencer), PB (brand B, influencer), PS (brand A, smm)
insert into public.projects (id, brand_id, service_key, title, brief) values
  ('00000000-0000-4000-a800-00000000000a', '00000000-0000-4000-d800-00000000000a', 'influencer',
   'P08 Summer Lawn', '{"product": "Lawn", "creator_budget": 999999, "dos": "Smile"}'),
  ('00000000-0000-4000-a800-00000000000b', '00000000-0000-4000-d800-00000000000b', 'influencer',
   'P08 Brand B', '{}'),
  ('00000000-0000-4000-a800-00000000000c', '00000000-0000-4000-d800-00000000000a', 'smm',
   'P08 SMM', '{}');

-- Shortlist rows (as the system: the trigger forces suggested + hidden)
insert into public.campaign_creators (id, project_id, creator_id, creator_fee, deliverables_summary,
                                      post_by, notes_internal) values
  ('00000000-0000-4000-b800-0000000000a1', '00000000-0000-4000-a800-00000000000a',
   '00000000-0000-4000-e800-0000000000c1', 20000, '1 reel + 3 stories', '2026-12-20', 'cc secret'),
  ('00000000-0000-4000-b800-0000000000a2', '00000000-0000-4000-a800-00000000000a',
   '00000000-0000-4000-e800-0000000000c2', 32000, '1 reel', '2026-12-21', null),
  ('00000000-0000-4000-b800-0000000000a3', '00000000-0000-4000-a800-00000000000a',
   '00000000-0000-4000-e800-0000000000c3', 15000, '1 reel + collab', null, null),
  ('00000000-0000-4000-b800-0000000000b1', '00000000-0000-4000-a800-00000000000b',
   '00000000-0000-4000-e800-0000000000c1', 25000, '2 posts', null, null);

-- A watermarked sample of C1 for brand A's shortlist (as if uploaded)
insert into storage.objects (bucket_id, name, metadata) values
  ('creator-samples', '00000000-0000-4000-b800-0000000000a1/00000000-0000-4000-9800-000000000001.webp',
   '{"mimetype": "image/webp", "size": 4096}'),
  ('creator-samples', '00000000-0000-4000-b800-0000000000b1/00000000-0000-4000-9800-000000000002.webp',
   '{"mimetype": "image/webp", "size": 4096}');
insert into public.campaign_creator_samples (campaign_creator_id, storage_path) values
  ('00000000-0000-4000-b800-0000000000a1',
   '00000000-0000-4000-b800-0000000000a1/00000000-0000-4000-9800-000000000001.webp'),
  ('00000000-0000-4000-b800-0000000000b1',
   '00000000-0000-4000-b800-0000000000b1/00000000-0000-4000-9800-000000000002.webp');

-- Setup checks
select public.t_check((select bool_and(status = 'suggested' and not visible_to_brand)
  from public.campaign_creators where project_id::text like '00000000-0000-4000-a800-%'),
  'rows start suggested + hidden');
select public.t_check((select count(*) = 4 from public.campaign_creator_events e
  join public.campaign_creators cc on cc.id = e.campaign_creator_id
  where cc.project_id::text like '00000000-0000-4000-a800-%' and e.to_status = 'suggested'
    and e.actor_role = 'system'), 'insert logged');
select public.t_check((select mime = 'image/webp' and size_bytes = 4096
  from public.campaign_creator_samples
  where campaign_creator_id = '00000000-0000-4000-b800-0000000000a1'), 'sample type from object');
select public.t_raises('insert into public.campaign_creator_samples (campaign_creator_id, storage_path)
  values (''00000000-0000-4000-b800-0000000000a2'',
  ''00000000-0000-4000-b800-0000000000a1/00000000-0000-4000-9800-000000000001.webp'')', '22023',
  'sample path must be in its own row folder');
select public.t_raises('insert into public.campaign_creators (project_id, creator_id) values
  (''00000000-0000-4000-a800-00000000000c'', ''00000000-0000-4000-e800-0000000000c3'')', '22023',
  'creators only on influencer / UGC projects');
select public.t_raises('insert into public.campaign_creators (project_id, creator_id) values
  (''00000000-0000-4000-a800-00000000000b'', ''00000000-0000-4000-e800-0000000000c9'')', '22023',
  'blocked creator cannot be added');
select public.t_raises('update public.campaign_creators set status = ''paid''
  where id = ''00000000-0000-4000-b800-0000000000a1''', '42501', 'system cannot skip states either');

-- Anonymous visitor: nothing ------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select public.t_raises('select * from public.campaign_creators', '42501', 'anon: no table');
select public.t_raises('select * from public.campaign_creator_events', '42501', 'anon: no log');
select public.t_raises('select * from public.campaign_creator_samples', '42501', 'anon: no samples');
select public.t_raises('select * from public.brand_shortlist(''00000000-0000-4000-a800-00000000000a'')',
  '42501', 'anon: no brand_shortlist');
select public.t_raises('select * from public.brand_shortlist_projects()', '42501', 'anon: no list');
select public.t_raises('select * from public.my_campaigns()', '42501', 'anon: no my_campaigns');
select public.t_raises('select * from public.brand_public()', '42501', 'anon: no brand_public');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000a1'',
  ''approve'')', '42501', 'anon cannot decide');
select public.t_raises('select public.creator_respond_invite(''00000000-0000-4000-b800-0000000000a1'',
  ''accept'')', '42501', 'anon cannot respond');
select public.t_raises('select public.admin_share_shortlist(''00000000-0000-4000-a800-00000000000a'',
  array[''00000000-0000-4000-b800-0000000000a1'']::uuid[])', '42501', 'anon cannot share');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'creator-samples'),
  'anon reads no samples');

set local role authenticated;

-- Brand A before sharing: nothing ----------------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000002');
select public.t_check((select count(*) = 0 from public.brand_shortlist(
  '00000000-0000-4000-a800-00000000000a')), 'suggested rows are invisible to the brand');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'creator-samples'),
  'no samples before sharing');

-- Admin: direct edits limited, share --------------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000001');
select public.t_raises('update public.campaign_creators set status = ''shortlisted''
  where id = ''00000000-0000-4000-b800-0000000000a1''', '42501', 'admin cannot set status directly');
select public.t_raises('update public.campaign_creators set visible_to_brand = true
  where id = ''00000000-0000-4000-b800-0000000000a1''', '42501', 'admin cannot set visibility directly');
select public.t_raises('update public.campaign_creators set invited_at = now()
  where id = ''00000000-0000-4000-b800-0000000000a1''', '42501', 'admin cannot set timestamps');
select public.t_check(public.t_rows('update public.campaign_creators set promo_code = ''NOOR-LH07''
  where id = ''00000000-0000-4000-b800-0000000000a1''') = 1, 'admin edits promo code');
select public.t_raises('select public.admin_set_cc_status(''00000000-0000-4000-b800-0000000000a1'',
  ''paid'')', '42501', 'admin cannot jump suggested → paid');
select public.t_raises('select public.admin_set_cc_status(''00000000-0000-4000-b800-0000000000a1'',
  ''invited'')', '22023', 'invite only through its own action');
select public.t_raises('select public.admin_set_cc_status(''00000000-0000-4000-b800-0000000000a1'',
  ''brand_approved'')', '22023', 'admin cannot approve for the brand');
select public.t_check(public.admin_invite_approved('00000000-0000-4000-a800-00000000000a') = 0,
  'nothing to invite before brand decides');
select public.t_check(public.admin_share_shortlist('00000000-0000-4000-a800-00000000000a',
  array['00000000-0000-4000-b800-0000000000a1', '00000000-0000-4000-b800-0000000000a2',
        '00000000-0000-4000-b800-0000000000a3', '00000000-0000-4000-b800-0000000000b1']::uuid[]) = 3,
  'share 3 (row of another project ignored)');
select public.t_check((select stage = 'shortlist' from public.projects
  where id = '00000000-0000-4000-a800-00000000000a'), 'project stage → shortlist');
select public.t_check((select status = 'suggested' and not visible_to_brand
  from public.campaign_creators where id = '00000000-0000-4000-b800-0000000000b1'),
  'brand B row untouched');

-- Brand A: anonymized shortlist only ----------------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000002');
select public.t_check((select count(*) = 0 from public.campaign_creators), 'brand: no table rows');
select public.t_check((select count(*) = 0 from public.campaign_creator_events), 'brand: no log');
select public.t_check((select count(*) = 0 from public.campaign_creator_samples), 'brand: no samples table');
select public.t_check((select count(*) = 0 from public.creators), 'brand reads no creators');
select public.t_check((select count(*) = 0 from public.creator_private), 'brand reads no creator_private');
select public.t_check((select count(*) = 0 from public.profiles
  where id in ('00000000-0000-4000-f800-000000000004', '00000000-0000-4000-f800-000000000005')),
  'brand reads no creator profiles');
select public.t_check((select count(*) = 3 from public.brand_shortlist(
  '00000000-0000-4000-a800-00000000000a')), 'brand A sees its 3 shortlisted');
select public.t_check((select bool_and(
    (select array_agg(k order by k) from jsonb_object_keys(to_jsonb(s)) k) =
    array['audience_women_pct', 'cc_id', 'city', 'code', 'creator_fee', 'deliverables_summary',
          'engagement_band', 'follower_range', 'niches', 'post_by', 'sample_paths', 'status', 'tier'])
  from public.brand_shortlist('00000000-0000-4000-a800-00000000000a') s),
  'brand_shortlist returns only the allowed columns');
select public.t_check((select bool_and(
    to_jsonb(s)::text not like '%e800-0000000000c%'          -- creator ids
    and to_jsonb(s)::text not like '%f800-00000000000%'      -- user ids
    and to_jsonb(s)::text not like '%Secret Legal Name%'
    and to_jsonb(s)::text not like '%secret_handle%'
    and to_jsonb(s)::text not like '%+923001112223%'
    and to_jsonb(s)::text not like '%private.invalid%'
    and to_jsonb(s)::text not like '%31234%'
    and to_jsonb(s)::text not like '%cc secret%')
  from public.brand_shortlist('00000000-0000-4000-a800-00000000000a') s),
  'no identity, contact, exact followers or internal notes reach the brand');
select public.t_check((select engagement_band = '4–5%' and follower_range = '25k–40k'
  and cardinality(sample_paths) = 1
  and sample_paths[1] like '00000000-0000-4000-b800-0000000000a1/%'
  from public.brand_shortlist('00000000-0000-4000-a800-00000000000a')
  where cc_id = '00000000-0000-4000-b800-0000000000a1'), 'band, range and random sample path');
select public.t_check((select count(*) = 0 from public.brand_shortlist(
  '00000000-0000-4000-a800-00000000000b')), 'brand A cannot read brand B shortlist');
select public.t_check((select count(*) = 1 and sum(pending) = 3 from public.brand_shortlist_projects()),
  'brand A: one project with 3 pending');
select public.t_check((select count(*) = 1 from storage.objects where bucket_id = 'creator-samples'),
  'brand A reads only its own sample object');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'creator-samples'
  and name like '%e800-%'), 'sample object names hold no creator id');
select public.t_check((select count(*) = 1 and bool_and(name = 'P08 brand A')
  from public.brand_public() where name like 'P08 %'), 'brand_public: own brand only');
select public.t_raises('select notes_internal from public.brands', '42501', 'brand notes stay internal');
select public.t_raises('insert into storage.objects (bucket_id, name) values (''creator-samples'',
  ''00000000-0000-4000-b800-0000000000a1/00000000-0000-4000-9800-000000000009.webp'')',
  '42501', 'brand cannot upload samples');
select public.t_raises('update public.campaign_creators set status = ''brand_approved''', '42501',
  'brand cannot set status directly');
select public.t_check(public.t_rows('update public.campaign_creators set creator_fee = 1') = 0,
  'brand cannot edit shortlist rows');
select public.t_raises('select public.admin_share_shortlist(''00000000-0000-4000-a800-00000000000b'',
  array[''00000000-0000-4000-b800-0000000000b1'']::uuid[])', '42501', 'brand cannot share');
select public.t_raises('select public.admin_invite_approved(''00000000-0000-4000-a800-00000000000a'')',
  '42501', 'brand cannot invite');
select public.t_raises('select public.admin_set_cc_status(''00000000-0000-4000-b800-0000000000a1'',
  ''dropped'')', '42501', 'brand cannot use admin status RPC');
select public.t_raises('select public.creator_respond_invite(''00000000-0000-4000-b800-0000000000a1'',
  ''accept'')', '42501', 'brand cannot answer an invite');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000b1'',
  ''approve'')', '42501', 'brand A cannot decide on brand B row');
select public.t_check((select public.t_error('select public.brand_decide_creator(
  ''00000000-0000-4000-b800-0000000000b1'', ''approve'')') not similar to '%(LH|KR|IS|XX)-[0-9]%'),
  'refusals never name a creator');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000a1'',
  ''invited'')', '22023', 'brand cannot pick any status');
select public.t_check(public.brand_decide_creator('00000000-0000-4000-b800-0000000000a1', 'approve')
  = 'brand_approved', 'approve C1');
select public.t_check(public.brand_decide_creator('00000000-0000-4000-b800-0000000000a2', 'approve')
  = 'brand_approved', 'approve C2');
select public.t_check(public.brand_decide_creator('00000000-0000-4000-b800-0000000000a3', 'pass')
  = 'brand_passed', 'pass C3');
select public.t_check(public.brand_decide_creator('00000000-0000-4000-b800-0000000000a3', 'undo')
  = 'shortlisted', 'undo a pass');
select public.t_check(public.brand_decide_creator('00000000-0000-4000-b800-0000000000a3', 'pass')
  = 'brand_passed', 'pass C3 again');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000a1'',
  ''pass'')', '42501', 'approved → passed needs an undo first');

-- Brand B: nothing of brand A ---------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000003');
select public.t_check((select count(*) = 0 from public.brand_shortlist(
  '00000000-0000-4000-a800-00000000000a')), 'brand B cannot read brand A shortlist');
select public.t_check((select count(*) = 0 from public.brand_shortlist_projects()),
  'brand B has no shortlist yet');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'creator-samples'),
  'brand B reads no samples');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000a3'',
  ''undo'')', '42501', 'brand B cannot undo brand A decision');

-- Admin: invite ------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000001');
select public.t_check(public.admin_invite_approved('00000000-0000-4000-a800-00000000000a') = 2,
  'invite the 2 approved');
select public.t_check((select brand_decided_by = '00000000-0000-4000-f800-000000000002'
  and invited_at is not null from public.campaign_creators
  where id = '00000000-0000-4000-b800-0000000000a1'), 'who decided + when invited are stored');
select public.t_check((select count(*) = 1 from public.campaign_creator_events
  where campaign_creator_id = '00000000-0000-4000-b800-0000000000a1' and to_status = 'brand_approved'
    and actor_id = '00000000-0000-4000-f800-000000000002' and actor_role = 'brand'),
  'brand decision logged with who');

-- Creator C1 ---------------------------------------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000004');
select public.t_check((select count(*) = 0 from public.campaign_creators), 'creator: no table rows');
select public.t_check((select count(*) = 0 from public.campaign_creator_events), 'creator: no log');
select public.t_check((select count(*) = 1 and bool_and(id = '00000000-0000-4000-e800-0000000000c1')
  from public.creators), 'creator sees only own creator row');
select public.t_check((select count(*) <= 1 from public.creator_private), 'creator: own private row only');
select public.t_check((select count(*) = 0 from public.profiles
  where id in ('00000000-0000-4000-f800-000000000002', '00000000-0000-4000-f800-000000000003',
               '00000000-0000-4000-f800-000000000005')), 'creator reads no brand staff / other creators');
select public.t_check((select count(*) = 0 from public.brand_members), 'creator reads no brand members');
select public.t_check((select count(*) = 0 from public.projects), 'creator reads no projects table');
select public.t_check((select count(*) = 0 from public.deliverables), 'creator reads no deliverables');
select public.t_check((select count(*) = 0 from public.project_stage_history), 'creator: no stage history');
select public.t_check((select count(*) = 0 from storage.objects where bucket_id = 'creator-samples'),
  'creator reads no samples');
select public.t_check((select count(*) = 0 from public.brand_shortlist(
  '00000000-0000-4000-a800-00000000000a')), 'creator gets no shortlist');
select public.t_check((select count(*) = 1 from public.my_campaigns()),
  'my_campaigns: the invite only (brand B suggested row hidden)');
select public.t_check((select
    (select array_agg(k order by k) from jsonb_object_keys(to_jsonb(m)) k) =
    array['brand_logo_url', 'brand_name', 'brief', 'brief_override', 'cc_id', 'creator_fee',
          'deliverables_summary', 'invited_at', 'post_by', 'project_title', 'promo_code',
          'responded_at', 'status']
    and brand_name = 'P08 brand A' and status = 'invited' and promo_code = 'NOOR-LH07'
    and brief ? 'product' and not brief ? 'creator_budget'
    and to_jsonb(m)::text not like '%Staff%' and to_jsonb(m)::text not like '%cc secret%'
  from public.my_campaigns() m), 'my_campaigns: brand name + brief only, no budget, staff or notes');
select public.t_check((select count(*) = 1 and bool_and(name = 'P08 brand A')
  from public.brand_public() where name like 'P08 %'), 'brand_public: brand of the invite only');
select public.t_raises('select public.creator_respond_invite(''00000000-0000-4000-b800-0000000000a2'',
  ''accept'')', '42501', 'creator cannot answer another creator invite');
select public.t_raises('select public.creator_respond_invite(''00000000-0000-4000-b800-0000000000b1'',
  ''accept'')', '42501', 'creator cannot accept a row that was never invited');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000a1'',
  ''approve'')', '42501', 'creator cannot decide as brand');
select public.t_check(public.creator_respond_invite('00000000-0000-4000-b800-0000000000a1', 'accept')
  = 'accepted', 'C1 accepts');
select public.t_raises('select public.creator_respond_invite(''00000000-0000-4000-b800-0000000000a1'',
  ''decline'')', '42501', 'answer only once');

-- Creator C2 declines
select public.t_as('00000000-0000-4000-f800-000000000005');
select public.t_check((select count(*) = 1 from public.my_campaigns()), 'C2 sees only own invite');
select public.t_check(public.creator_respond_invite('00000000-0000-4000-b800-0000000000a2', 'decline')
  = 'declined', 'C2 declines');

-- Admin: contract, deliverables, later states --------------------------------------------------------
select public.t_as('00000000-0000-4000-f800-000000000001');
select public.t_raises('select public.admin_mark_contracted(''00000000-0000-4000-b800-0000000000a2'',
  (now() at time zone ''Asia/Karachi'')::date)', '42501', 'a declined creator cannot be contracted');
select public.t_raises('select public.admin_mark_contracted(''00000000-0000-4000-b800-0000000000a1'',
  (now() at time zone ''Asia/Karachi'')::date + 1)', '22023', 'signing date cannot be in the future');
select public.t_check(public.admin_mark_contracted('00000000-0000-4000-b800-0000000000a1',
  (now() at time zone 'Asia/Karachi')::date) = 2, '1 reel + 3 stories → 2 deliverables');
select public.t_check((select count(*) = 2
  and bool_and(due_date = '2026-12-20' and title like '%-% · %')
  and bool_or(kind = 'reel') and bool_or(kind = 'story_set' and title like '% · 3 stories')
  from public.deliverables where campaign_creator_id = '00000000-0000-4000-b800-0000000000a1'),
  'deliverables: kinds, titles, due date');
select public.t_raises('select public.admin_mark_contracted(''00000000-0000-4000-b800-0000000000a1'',
  (now() at time zone ''Asia/Karachi'')::date)', '42501', 'contract only once');
select public.t_check((select stage = 'contracting' from public.projects
  where id = '00000000-0000-4000-a800-00000000000a'), 'project stage → contracting');
select public.t_check(public.admin_set_cc_status('00000000-0000-4000-b800-0000000000a1', 'drafting')
  = 'drafting', 'contracted → drafting');
select public.t_raises('select public.admin_set_cc_status(''00000000-0000-4000-b800-0000000000a1'',
  ''posted'')', '42501', 'drafting → posted skips the draft');
select public.t_raises('select public.admin_set_cc_status(''00000000-0000-4000-b800-0000000000a1'',
  ''suggested'')', '42501', 'cannot go back to suggested after contract');
select public.t_check(public.t_rows('delete from public.campaign_creators
  where id = ''00000000-0000-4000-b800-0000000000a1''') = 0, 'contracted rows cannot be deleted');
select public.t_check(public.t_rows('delete from public.campaign_creators
  where id = ''00000000-0000-4000-b800-0000000000b1''') = 1, 'suggested rows can be deleted');
select public.t_check((select array_agg(to_status::text order by created_at, id) is not null
  and count(*) = 7 from public.campaign_creator_events
  where campaign_creator_id = '00000000-0000-4000-b800-0000000000a1'),
  'every step logged: suggested, shortlisted, approved, invited, accepted, contracted, drafting');
select public.t_check((select count(*) = 1 from public.campaign_creator_events
  where campaign_creator_id = '00000000-0000-4000-b800-0000000000a1' and to_status = 'accepted'
    and actor_id = '00000000-0000-4000-f800-000000000004' and actor_role = 'creator'),
  'creator answer logged with who');

-- Brand A sees the outcome, still anonymized
select public.t_as('00000000-0000-4000-f800-000000000002');
select public.t_check((select count(*) = 3 and bool_or(status = 'drafting')
  and bool_or(status = 'declined') from public.brand_shortlist('00000000-0000-4000-a800-00000000000a')),
  'brand sees statuses after the invite');
select public.t_raises('select public.brand_decide_creator(''00000000-0000-4000-b800-0000000000a1'',
  ''undo'')', '42501', 'brand cannot undo after the invite');

select public.t_check(not exists (select 1 from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
  'every public table has RLS on');

select 'all tests passed' as result;
rollback;
