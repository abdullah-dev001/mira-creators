-- P07: influencer campaign flow (anonymized shortlist).
--
-- Anti-bypass rules enforced here, not in the UI:
-- * Brands never read campaign_creators, creators or samples tables. They get only the
--   brand_shortlist() columns (code, city, niches, tier, follower range, engagement band, women %,
--   fee, deliverables, sample paths). Sample paths are {cc_id}/{random uuid}.ext: no creator id.
-- * Creators never read campaign_creators, projects or deliverables directly (those carry brand
--   staff ids such as reviewed_by / changed_by). They use my_campaigns() and brand_public().
-- * Status changes only through the RPCs below: clients have no grant on status / visibility /
--   timestamps, and a trigger rejects any jump that cc_transition_allowed() does not list,
--   for every caller. Every change is written to campaign_creator_events (who, role, when).
-- Error messages never name a creator.

create type public.cc_status as enum (
  'suggested', 'shortlisted', 'brand_approved', 'brand_passed', 'invited', 'accepted', 'declined',
  'contracted', 'drafting', 'draft_submitted', 'changes_requested', 'draft_approved', 'posted',
  'reported', 'paid', 'dropped'
);

-- Tables ------------------------------------------------------------------------------------------

create table public.campaign_creators (
  id uuid primary key default gen_random_uuid(),
  -- restrict: a project with creators on it is never deleted, so the dispute log survives.
  project_id uuid not null references public.projects (id) on delete restrict,
  creator_id uuid not null references public.creators (id) on delete restrict,
  status public.cc_status not null default 'suggested',
  visible_to_brand boolean not null default false,
  creator_fee numeric(12, 2) check (creator_fee >= 0),
  deliverables_summary text check (char_length(deliverables_summary) <= 200),
  post_by date,
  promo_code text check (promo_code ~ '^[A-Z0-9-]{2,40}$'),
  brief_override text check (char_length(brief_override) <= 4000),
  brand_decided_by uuid references public.profiles (id) on delete set null,
  brand_decided_at timestamptz,
  invited_at timestamptz,
  responded_at timestamptz,
  contracted_at timestamptz,
  notes_internal text check (char_length(notes_internal) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, creator_id)
);

create index campaign_creators_creator_idx on public.campaign_creators (creator_id, status);
create index campaign_creators_decided_by_idx on public.campaign_creators (brand_decided_by);

create trigger set_updated_at before update on public.campaign_creators
  for each row execute function private.set_updated_at();

-- Dispute log: one row per status change (and the first insert). Written only by the trigger.
create table public.campaign_creator_events (
  id uuid primary key default gen_random_uuid(),
  campaign_creator_id uuid not null references public.campaign_creators (id) on delete cascade,
  from_status public.cc_status,
  to_status public.cc_status not null,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role text not null check (actor_role in ('admin', 'brand', 'creator', 'system')),
  created_at timestamptz not null default now()
);

create index campaign_creator_events_cc_idx
  on public.campaign_creator_events (campaign_creator_id, created_at);
create index campaign_creator_events_actor_idx on public.campaign_creator_events (actor_id);

-- Watermarked samples picked for one shortlist row. Path: {cc_id}/{uuid}.{ext}.
create table public.campaign_creator_samples (
  id uuid primary key default gen_random_uuid(),
  campaign_creator_id uuid not null references public.campaign_creators (id) on delete cascade,
  storage_path text not null unique
    check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  mime text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create index campaign_creator_samples_cc_idx
  on public.campaign_creator_samples (campaign_creator_id, created_at);

alter table public.deliverables
  add constraint deliverables_campaign_creator_id_fkey
    foreign key (campaign_creator_id) references public.campaign_creators (id) on delete set null;
create index deliverables_campaign_creator_idx on public.deliverables (campaign_creator_id);

-- Status rules ------------------------------------------------------------------------------------
-- The only list of legal moves. 'system' (SQL editor / secret key) follows the admin rules.

create function private.cc_transition_allowed(
  p_from public.cc_status,
  p_to public.cc_status,
  p_role text
)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select case p_role
    when 'brand' then p_from::text || '>' || p_to::text = any (array[
      'shortlisted>brand_approved', 'shortlisted>brand_passed',
      'brand_approved>shortlisted', 'brand_passed>shortlisted'])
    when 'creator' then p_from::text || '>' || p_to::text = any (array[
      'invited>accepted', 'invited>declined',
      'drafting>draft_submitted', 'changes_requested>draft_submitted'])
    when 'admin' then p_from::text || '>' || p_to::text = any (array[
      'suggested>shortlisted', 'shortlisted>suggested',
      'brand_approved>invited',
      'accepted>contracted', 'contracted>drafting',
      'drafting>draft_submitted', 'changes_requested>draft_submitted',
      'draft_submitted>changes_requested', 'draft_submitted>draft_approved',
      'draft_approved>posted', 'posted>reported', 'reported>paid'])
      or (p_to = 'dropped' and p_from not in ('posted', 'reported', 'paid', 'dropped'))
    else false
  end;
$$;

create function private.cc_actor_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then 'system'
    when private.is_admin() then 'admin'
    when private.is_active() then private.my_role()::text
    else 'none'
  end;
$$;

revoke all on function private.cc_transition_allowed(public.cc_status, public.cc_status, text),
  private.cc_actor_role() from public;
grant execute on function private.cc_transition_allowed(public.cc_status, public.cc_status, text),
  private.cc_actor_role() to authenticated;

create function private.guard_campaign_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := private.cc_actor_role();
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.projects p
                   where p.id = new.project_id and p.service_key in ('influencer', 'ugc')) then
      raise exception 'creators can only be added to influencer or UGC projects'
        using errcode = '22023';
    end if;
    if not exists (select 1 from public.creators c
                   where c.id = new.creator_id and c.status = 'active') then
      raise exception 'creator is not active' using errcode = '22023';
    end if;
    -- Every row starts hidden and suggested; nothing else can be set on insert.
    new.status := 'suggested';
    new.visible_to_brand := false;
    new.brand_decided_by := null;
    new.brand_decided_at := null;
    new.invited_at := null;
    new.responded_at := null;
    new.contracted_at := null;
    return new;
  end if;

  if new.project_id is distinct from old.project_id or new.creator_id is distinct from old.creator_id
  then
    raise exception 'project and creator cannot change' using errcode = '42501';
  end if;
  if new.status is distinct from old.status
     and not private.cc_transition_allowed(old.status,
           new.status, case v_role when 'system' then 'admin' else v_role end) then
    raise exception 'status change not allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function private.log_campaign_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.campaign_creator_events
      (campaign_creator_id, from_status, to_status, actor_id, actor_role)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status,
            (select auth.uid()),
            case private.cc_actor_role() when 'none' then 'system' else private.cc_actor_role() end);
  end if;
  return null;
end;
$$;

-- Sample rows: path in this row's folder, object already uploaded, type + size from the object.
create function private.check_cc_sample()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb;
  v_ext text;
begin
  if split_part(new.storage_path, '/', 1) <> new.campaign_creator_id::text then
    raise exception 'file path does not match the shortlist row' using errcode = '22023';
  end if;
  select o.metadata into v_meta from storage.objects o
    where o.bucket_id = 'creator-samples' and o.name = new.storage_path;
  if v_meta is null then
    raise exception 'file not uploaded' using errcode = '22023';
  end if;
  new.mime := v_meta ->> 'mimetype';
  new.size_bytes := (v_meta ->> 'size')::bigint;
  v_ext := substring(new.storage_path from '\.([a-z]+)$');
  if (v_ext, new.mime) not in (('jpg', 'image/jpeg'), ('png', 'image/png'), ('webp', 'image/webp'))
  then
    raise exception 'file type not allowed' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_campaign_creator(), private.log_campaign_creator(),
  private.check_cc_sample() from public;

create trigger guard_campaign_creator before insert or update on public.campaign_creators
  for each row execute function private.guard_campaign_creator();
create trigger log_campaign_creator after insert or update of status on public.campaign_creators
  for each row execute function private.log_campaign_creator();
create trigger check_cc_sample before insert or update on public.campaign_creator_samples
  for each row execute function private.check_cc_sample();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.campaign_creators enable row level security;
alter table public.campaign_creator_events enable row level security;
alter table public.campaign_creator_samples enable row level security;

revoke all on table public.campaign_creators, public.campaign_creator_events,
  public.campaign_creator_samples from anon, authenticated;
-- Admin edits only these columns directly; status, visibility and timestamps go through the RPCs.
grant select, delete on table public.campaign_creators to authenticated;
grant insert (project_id, creator_id, creator_fee, deliverables_summary, post_by, promo_code,
              brief_override, notes_internal)
  on table public.campaign_creators to authenticated;
grant update (creator_fee, deliverables_summary, post_by, promo_code, brief_override, notes_internal)
  on table public.campaign_creators to authenticated;
grant select on table public.campaign_creator_events to authenticated;
grant select, delete on table public.campaign_creator_samples to authenticated;
grant insert (campaign_creator_id, storage_path) on table public.campaign_creator_samples
  to authenticated;
grant all on table public.campaign_creators, public.campaign_creator_events,
  public.campaign_creator_samples to service_role;

create policy campaign_creators_select on public.campaign_creators for select to authenticated
  using ((select private.is_admin()));
create policy campaign_creators_insert on public.campaign_creators for insert to authenticated
  with check ((select private.is_admin()));
create policy campaign_creators_update on public.campaign_creators for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
-- Only rows nobody outside Mira has seen yet can be deleted (the rest are dropped, and logged).
create policy campaign_creators_delete on public.campaign_creators for delete to authenticated
  using ((select private.is_admin()) and status = 'suggested');

create policy campaign_creator_events_select on public.campaign_creator_events for select
  to authenticated using ((select private.is_admin()));

create policy campaign_creator_samples_select on public.campaign_creator_samples for select
  to authenticated using ((select private.is_admin()));
create policy campaign_creator_samples_insert on public.campaign_creator_samples for insert
  to authenticated with check ((select private.is_admin()));
create policy campaign_creator_samples_delete on public.campaign_creator_samples for delete
  to authenticated using ((select private.is_admin()));

-- Storage: creator-samples ------------------------------------------------------------------------
-- Admin uploads to {cc_id}/{uuid}.{ext}; a brand member reads a sample only while its row is on a
-- visible shortlist of a visible project of their own brand.

create function private.can_read_sample_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1
    from public.campaign_creator_samples s
    join public.campaign_creators cc on cc.id = s.campaign_creator_id
    join public.projects p on p.id = cc.project_id
    where s.storage_path = p_name
      and cc.visible_to_brand
      and p.visible_to_brand
      and p.brand_id in (select private.my_brand_ids())
  );
$$;

create function private.sample_path_ok(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
    and exists (select 1 from public.campaign_creators cc
                where cc.id::text = split_part(p_name, '/', 1));
$$;

revoke all on function private.can_read_sample_object(text), private.sample_path_ok(text)
  from public;
grant execute on function private.can_read_sample_object(text), private.sample_path_ok(text)
  to authenticated;

drop policy creator_samples_select on storage.objects;
drop policy creator_samples_insert on storage.objects;

create policy creator_samples_select on storage.objects for select to authenticated
  using (bucket_id = 'creator-samples' and (select private.can_read_sample_object(name)));
create policy creator_samples_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'creator-samples'
    and (select private.is_admin())
    and (select private.sample_path_ok(name))
  );

-- Brand RPCs --------------------------------------------------------------------------------------

-- The anonymized shortlist of one of the caller's own projects. Empty for anyone else.
create function private.brand_shortlist(p_project uuid)
returns table (
  cc_id uuid,
  code text,
  city text,
  niches text[],
  tier text,
  follower_range text,
  engagement_band text,
  audience_women_pct int,
  creator_fee numeric,
  deliverables_summary text,
  post_by date,
  status public.cc_status,
  sample_paths text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select cc.id, c.code, c.city, c.niches, c.tier, c.follower_range,
         case when c.engagement_rate is null then null
              else floor(c.engagement_rate)::int || '–' || (floor(c.engagement_rate)::int + 1) || '%'
         end,
         c.audience_women_pct, cc.creator_fee, cc.deliverables_summary, cc.post_by, cc.status,
         coalesce((select array_agg(s.storage_path order by s.created_at)
                   from public.campaign_creator_samples s
                   where s.campaign_creator_id = cc.id), '{}')
  from public.campaign_creators cc
  join public.creators c on c.id = cc.creator_id
  join public.projects p on p.id = cc.project_id
  where cc.project_id = p_project
    and cc.visible_to_brand
    and p.visible_to_brand
    and private.my_role() = 'brand'
    and p.brand_id in (select private.my_brand_ids())
  order by c.code;
$$;

-- The caller's projects that have a shortlist, with counts (Approvals page + badge).
create function private.brand_shortlist_projects()
returns table (
  project_id uuid,
  title text,
  slug text,
  total int,
  pending int,
  approved int
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.title, p.slug, count(*)::int,
         count(*) filter (where cc.status = 'shortlisted')::int,
         count(*) filter (where cc.status not in ('shortlisted', 'brand_passed', 'dropped'))::int
  from public.campaign_creators cc
  join public.projects p on p.id = cc.project_id
  where cc.visible_to_brand
    and p.visible_to_brand
    and p.archived_at is null
    and private.my_role() = 'brand'
    and p.brand_id in (select private.my_brand_ids())
  group by p.id
  order by count(*) filter (where cc.status = 'shortlisted') desc, max(p.updated_at) desc;
$$;

create function private.brand_decide_creator(p_cc uuid, p_decision text)
returns public.cc_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status public.cc_status;
  v_to public.cc_status;
begin
  if private.my_role() is distinct from 'brand' or not private.is_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select cc.status into v_status
  from public.campaign_creators cc
  join public.projects p on p.id = cc.project_id
  where cc.id = p_cc
    and cc.visible_to_brand
    and p.visible_to_brand
    and p.brand_id in (select private.my_brand_ids())
  for update of cc;
  if v_status is null then
    raise exception 'not found or not allowed' using errcode = '42501';
  end if;
  v_to := case p_decision
    when 'approve' then 'brand_approved'
    when 'pass' then 'brand_passed'
    when 'undo' then 'shortlisted'
  end;
  if v_to is null then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  if not private.cc_transition_allowed(v_status, v_to, 'brand') then
    raise exception 'this creator can no longer be changed' using errcode = '42501';
  end if;
  update public.campaign_creators
    set status = v_to,
        brand_decided_by = case when v_to = 'shortlisted' then null else (select auth.uid()) end,
        brand_decided_at = case when v_to = 'shortlisted' then null else now() end
    where id = p_cc;
  return v_to;
end;
$$;

-- Creator RPCs ------------------------------------------------------------------------------------

create function private.creator_respond_invite(p_cc uuid, p_decision text)
returns public.cc_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_to public.cc_status := case p_decision when 'accept' then 'accepted'
                                           when 'decline' then 'declined' end;
begin
  if private.my_role() is distinct from 'creator' or private.my_creator_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_to is null then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  update public.campaign_creators
    set status = v_to, responded_at = now()
    where id = p_cc and creator_id = private.my_creator_id() and status = 'invited';
  if not found then
    raise exception 'not found or not waiting for an answer' using errcode = '42501';
  end if;
  return v_to;
end;
$$;

-- The caller's own campaigns from the invite on. Brand name + logo only, never brand staff,
-- agency fee, budget or other creators. Brief: only the parts meant for creators.
create function private.my_campaigns()
returns table (
  cc_id uuid,
  project_title text,
  brand_name text,
  brand_logo_url text,
  status public.cc_status,
  creator_fee numeric,
  deliverables_summary text,
  post_by date,
  promo_code text,
  brief jsonb,
  brief_override text,
  invited_at timestamptz,
  responded_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select cc.id, p.title, b.name, b.logo_url, cc.status, cc.creator_fee, cc.deliverables_summary,
         cc.post_by, cc.promo_code,
         coalesce((select jsonb_object_agg(e.key, e.value)
                   from jsonb_each(p.brief) e
                   where e.key = any (array['product', 'goal', 'audience', 'cities', 'platforms',
                                            'launch_date', 'dos', 'donts', 'video_length',
                                            'hooks'])), '{}'::jsonb),
         cc.brief_override, cc.invited_at, cc.responded_at
  from public.campaign_creators cc
  join public.projects p on p.id = cc.project_id
  join public.brands b on b.id = p.brand_id
  where cc.creator_id = private.my_creator_id()
    and private.my_role() = 'creator'
    and cc.status not in ('suggested', 'shortlisted', 'brand_approved', 'brand_passed')
  order by cc.invited_at desc nulls last;
$$;

-- What a caller may see of a brand: members their own brands, creators the brands of their
-- campaigns from the invite on. Never notes, staff or contact details.
create function private.brand_public()
returns table (id uuid, name text, logo_url text, instagram_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.name, b.logo_url, b.instagram_url
  from public.brands b
  where b.id in (select private.my_brand_ids())
     or b.id in (
       select p.brand_id
       from public.campaign_creators cc
       join public.projects p on p.id = cc.project_id
       where cc.creator_id = private.my_creator_id()
         and private.my_role() = 'creator'
         and cc.status not in ('suggested', 'shortlisted', 'brand_approved', 'brand_passed')
     )
  order by b.name;
$$;

-- Admin RPCs --------------------------------------------------------------------------------------

-- Moves the project forward to p_stage (never back), when the service has that stage.
create function private.advance_project_stage(p_project uuid, p_stage text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_service public.service_key;
  v_stage text;
  v_stages text[];
begin
  select service_key, stage into v_service, v_stage from public.projects where id = p_project;
  v_stages := public.project_stages(v_service);
  if array_position(v_stages, p_stage) is not null
     and coalesce(array_position(v_stages, v_stage), 0) < array_position(v_stages, p_stage) then
    update public.projects set stage = p_stage where id = p_project;
  end if;
end;
$$;

create function private.admin_share_shortlist(p_project uuid, p_cc_ids uuid[])
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.campaign_creators
    set status = 'shortlisted', visible_to_brand = true
    where project_id = p_project and id = any (p_cc_ids) and status = 'suggested';
  get diagnostics n = row_count;
  if n > 0 then
    perform private.advance_project_stage(p_project, 'shortlist');
  end if;
  return n;
end;
$$;

create function private.admin_invite_approved(p_project uuid)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.campaign_creators
    set status = 'invited', invited_at = now()
    where project_id = p_project and status = 'brand_approved';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- accepted → contracted (agreement incl. non-circumvention signed outside the app on p_signed_on),
-- then one deliverable per item of the summary: '1 reel + 3 stories' → 1 reel + 1 story set.
create function private.admin_mark_contracted(p_cc uuid, p_signed_on date)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cc public.campaign_creators;
  v_code text;
  v_part text;
  v_match text[];
  v_qty int;
  v_word text;
  v_kind text;
  v_label text;
  n int := 0;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_signed_on is null or p_signed_on > current_date then
    raise exception 'signing date required (not in the future)' using errcode = '22023';
  end if;
  select * into v_cc from public.campaign_creators where id = p_cc for update;
  if v_cc.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if v_cc.status <> 'accepted' then
    raise exception 'status change not allowed' using errcode = '42501';
  end if;
  update public.campaign_creators
    set status = 'contracted', contracted_at = p_signed_on::timestamptz
    where id = p_cc;

  select c.code into v_code from public.creators c where c.id = v_cc.creator_id;
  if not exists (select 1 from public.deliverables d where d.campaign_creator_id = p_cc) then
    foreach v_part in array regexp_split_to_array(
      lower(coalesce(nullif(btrim(v_cc.deliverables_summary), ''), '1 reel')),
      '\s*(\+|,|&|\sand\s)\s*')
    loop
      v_match := regexp_match(v_part, '^\s*([0-9]{1,2})?\s*(.*)$');
      v_qty := least(greatest(coalesce(v_match[1]::int, 1), 1), 20);
      v_word := btrim(coalesce(v_match[2], ''));
      continue when v_word = '';
      v_kind := case
        when v_word ~ '^reels?\M' then 'reel'
        when v_word ~ '^stor(y|ies)\M' then 'story_set'
        when v_word ~ '^(posts?|statics?)\M' then 'post'
        when v_word ~ '^carousels?\M' then 'carousel'
        when v_word ~ '^(ugc|videos?|tiktoks?)\M' then 'ugc_video'
        else 'other'
      end;
      if v_kind in ('story_set', 'other') then
        v_label := case when v_kind = 'story_set'
                        then v_qty || case when v_qty = 1 then ' story' else ' stories' end
                        else initcap(left(btrim(v_part), 60)) end;
        insert into public.deliverables (project_id, campaign_creator_id, kind, title, due_date)
        values (v_cc.project_id, p_cc, v_kind, v_code || ' · ' || v_label, v_cc.post_by);
        n := n + 1;
      else
        v_label := case v_kind when 'reel' then 'Reel' when 'post' then 'Post'
                               when 'carousel' then 'Carousel' else 'Video' end;
        for i in 1..v_qty loop
          insert into public.deliverables (project_id, campaign_creator_id, kind, title, due_date)
          values (v_cc.project_id, p_cc, v_kind,
                  v_code || ' · ' || v_label || case when v_qty > 1 then ' ' || i else '' end,
                  v_cc.post_by);
          n := n + 1;
        end loop;
      end if;
    end loop;
  end if;
  perform private.advance_project_stage(v_cc.project_id, 'contracting');
  return n;
end;
$$;

-- Every other admin move (unshare, drafting … paid, dropped). Moves with side effects have their
-- own RPC above.
create function private.admin_set_cc_status(p_cc uuid, p_to public.cc_status)
returns public.cc_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_to in ('shortlisted', 'invited', 'contracted', 'brand_approved', 'brand_passed',
              'accepted', 'declined') then
    raise exception 'use the dedicated action for this status' using errcode = '22023';
  end if;
  -- The trigger checks the move itself (cc_transition_allowed).
  update public.campaign_creators
    set status = p_to,
        visible_to_brand = case when p_to = 'suggested' then false else visible_to_brand end
    where id = p_cc;
  if not found then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  return p_to;
end;
$$;

revoke all on function private.brand_shortlist(uuid), private.brand_shortlist_projects(),
  private.brand_decide_creator(uuid, text), private.creator_respond_invite(uuid, text),
  private.my_campaigns(), private.brand_public(), private.advance_project_stage(uuid, text),
  private.admin_share_shortlist(uuid, uuid[]), private.admin_invite_approved(uuid),
  private.admin_mark_contracted(uuid, date), private.admin_set_cc_status(uuid, public.cc_status)
  from public;
grant execute on function private.brand_shortlist(uuid), private.brand_shortlist_projects(),
  private.brand_decide_creator(uuid, text), private.creator_respond_invite(uuid, text),
  private.my_campaigns(), private.brand_public(),
  private.admin_share_shortlist(uuid, uuid[]), private.admin_invite_approved(uuid),
  private.admin_mark_contracted(uuid, date), private.admin_set_cc_status(uuid, public.cc_status)
  to authenticated;

-- Public wrappers (security invoker; the private functions do the checks) -------------------------

create function public.brand_shortlist(p_project uuid)
returns table (
  cc_id uuid,
  code text,
  city text,
  niches text[],
  tier text,
  follower_range text,
  engagement_band text,
  audience_women_pct int,
  creator_fee numeric,
  deliverables_summary text,
  post_by date,
  status public.cc_status,
  sample_paths text[]
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_shortlist(p_project); $$;

create function public.brand_shortlist_projects()
returns table (project_id uuid, title text, slug text, total int, pending int, approved int)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_shortlist_projects(); $$;

create function public.brand_decide_creator(p_cc uuid, p_decision text)
returns public.cc_status
language sql volatile security invoker set search_path = ''
as $$ select private.brand_decide_creator(p_cc, p_decision); $$;

create function public.creator_respond_invite(p_cc uuid, p_decision text)
returns public.cc_status
language sql volatile security invoker set search_path = ''
as $$ select private.creator_respond_invite(p_cc, p_decision); $$;

create function public.my_campaigns()
returns table (
  cc_id uuid,
  project_title text,
  brand_name text,
  brand_logo_url text,
  status public.cc_status,
  creator_fee numeric,
  deliverables_summary text,
  post_by date,
  promo_code text,
  brief jsonb,
  brief_override text,
  invited_at timestamptz,
  responded_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_campaigns(); $$;

create function public.brand_public()
returns table (id uuid, name text, logo_url text, instagram_url text)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_public(); $$;

create function public.admin_share_shortlist(p_project uuid, p_cc_ids uuid[])
returns int
language sql volatile security invoker set search_path = ''
as $$ select private.admin_share_shortlist(p_project, p_cc_ids); $$;

create function public.admin_invite_approved(p_project uuid)
returns int
language sql volatile security invoker set search_path = ''
as $$ select private.admin_invite_approved(p_project); $$;

create function public.admin_mark_contracted(p_cc uuid, p_signed_on date)
returns int
language sql volatile security invoker set search_path = ''
as $$ select private.admin_mark_contracted(p_cc, p_signed_on); $$;

create function public.admin_set_cc_status(p_cc uuid, p_to public.cc_status)
returns public.cc_status
language sql volatile security invoker set search_path = ''
as $$ select private.admin_set_cc_status(p_cc, p_to); $$;

revoke all on function public.brand_shortlist(uuid), public.brand_shortlist_projects(),
  public.brand_decide_creator(uuid, text), public.creator_respond_invite(uuid, text),
  public.my_campaigns(), public.brand_public(), public.admin_share_shortlist(uuid, uuid[]),
  public.admin_invite_approved(uuid), public.admin_mark_contracted(uuid, date),
  public.admin_set_cc_status(uuid, public.cc_status)
  from public, anon;
grant execute on function public.brand_shortlist(uuid), public.brand_shortlist_projects(),
  public.brand_decide_creator(uuid, text), public.creator_respond_invite(uuid, text),
  public.my_campaigns(), public.brand_public(), public.admin_share_shortlist(uuid, uuid[]),
  public.admin_invite_approved(uuid), public.admin_mark_contracted(uuid, date),
  public.admin_set_cc_status(uuid, public.cc_status)
  to authenticated;
