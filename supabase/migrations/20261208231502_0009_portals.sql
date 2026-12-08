-- P08 + P09: brand and creator portals.
-- * Creators get their deliverables through RPCs only (my_tasks, creator_submit_draft,
--   creator_add_post_link): never the deliverables tables, which carry brand staff ids and
--   internal feedback. Admin feedback meant for the creator lives in deliverables.creator_feedback.
-- * Creator drafts (files and the creator's own Drive links) are readable by admin and that creator
--   only. Brands keep reading through brand_deliverables(), which returns preview/final files only
--   and now returns published_url only once the deliverable is published (live).
-- * brand_team(): names + roles of the caller's own brand members.
-- * media_kits: a creator's public kit behind a random, revocable token. public_media_kit() returns
--   kit fields only: never the creator code, ids, campaigns or brands.

-- Admin → creator feedback ------------------------------------------------------------------------

alter table public.deliverables
  add column creator_feedback text check (char_length(creator_feedback) <= 2000);

-- Status rules: a creator's first draft may come straight after the contract, and the creator marks
-- the campaign posted by adding the live links. Admin gets the same first-draft move.

create or replace function private.cc_transition_allowed(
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
      'contracted>draft_submitted', 'drafting>draft_submitted',
      'changes_requested>draft_submitted', 'draft_approved>posted'])
    when 'admin' then p_from::text || '>' || p_to::text = any (array[
      'suggested>shortlisted', 'shortlisted>suggested',
      'brand_approved>invited',
      'accepted>contracted', 'contracted>drafting', 'contracted>draft_submitted',
      'drafting>draft_submitted', 'changes_requested>draft_submitted',
      'draft_submitted>changes_requested', 'draft_submitted>draft_approved',
      'draft_approved>posted', 'posted>reported', 'reported>paid'])
      or (p_to = 'dropped' and p_from not in ('posted', 'reported', 'paid', 'dropped'))
    else false
  end;
$$;

-- Creator helpers ---------------------------------------------------------------------------------

-- The caller's own deliverable (as an active creator), on a campaign from the contract on.
create function private.my_deliverable_cc(p_deliverable uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cc.id
  from public.deliverables d
  join public.campaign_creators cc on cc.id = d.campaign_creator_id
  where d.id = p_deliverable
    and private.my_role() = 'creator'
    and private.is_active()
    and cc.creator_id = private.my_creator_id()
    and cc.status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                      'draft_approved', 'posted', 'reported', 'paid');
$$;

-- A deliverable waiting for a draft from the caller.
create function private.creator_can_draft(p_deliverable uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.deliverables d
    join public.campaign_creators cc on cc.id = d.campaign_creator_id
    where d.id = p_deliverable
      and cc.id = private.my_deliverable_cc(p_deliverable)
      and cc.status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested')
      and d.status in ('pending', 'submitted', 'in_review', 'changes_requested')
  );
$$;

-- Storage: the creator uploads only into the folder of their own deliverable waiting for a draft.
create function private.creator_can_upload_deliverable_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.deliverable_path_ok(p_name)
    and private.creator_can_draft(split_part(p_name, '/', 2)::uuid);
$$;

-- Storage: the creator reads back only draft files of their own deliverables.
create function private.creator_can_read_deliverable_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.deliverable_files f
    where f.storage_path = p_name
      and f.kind = 'draft'
      and private.my_deliverable_cc(f.deliverable_id) is not null
  );
$$;

revoke all on function private.my_deliverable_cc(uuid), private.creator_can_draft(uuid),
  private.creator_can_upload_deliverable_object(text),
  private.creator_can_read_deliverable_object(text) from public;
grant execute on function private.my_deliverable_cc(uuid), private.creator_can_draft(uuid),
  private.creator_can_upload_deliverable_object(text),
  private.creator_can_read_deliverable_object(text) to authenticated;

create policy deliverables_objects_creator_select on storage.objects for select to authenticated
  using (bucket_id = 'deliverables'
         and (select private.creator_can_read_deliverable_object(name)));
create policy deliverables_objects_creator_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'deliverables'
              and (select private.creator_can_upload_deliverable_object(name)));

-- Creator RPCs ------------------------------------------------------------------------------------

-- The caller's deliverables (one campaign, or all), with only their draft files.
-- Never internal or brand feedback, reviewers, preview/final files or other creators.
create function private.my_tasks(p_cc uuid)
returns table (
  id uuid,
  cc_id uuid,
  project_title text,
  brand_name text,
  kind text,
  title text,
  platform public.platform,
  due_date date,
  scheduled_for timestamptz,
  caption text,
  status text,
  current_version int,
  creator_feedback text,
  published_url text,
  published_at timestamptz,
  can_upload boolean,
  can_post boolean,
  files jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, cc.id, p.title, b.name, d.kind, d.title, d.platform, d.due_date, d.scheduled_for,
         d.caption, d.status, d.current_version, d.creator_feedback, d.published_url,
         d.published_at, private.creator_can_draft(d.id),
         d.status in ('approved_brand', 'published'),
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', f.id, 'version', f.version, 'storage_path', f.storage_path,
             'external_url', f.external_url, 'mime', f.mime, 'note', f.note,
             'created_at', f.created_at) order by f.version desc, f.created_at desc)
           from public.deliverable_files f
           where f.deliverable_id = d.id and f.kind = 'draft'
         ), '[]'::jsonb)
  from public.deliverables d
  join public.campaign_creators cc on cc.id = d.campaign_creator_id
  join public.projects p on p.id = d.project_id
  join public.brands b on b.id = p.brand_id
  where (p_cc is null or cc.id = p_cc)
    and private.my_deliverable_cc(d.id) = cc.id
    and d.status <> 'cancelled'
  order by d.due_date nulls last, d.created_at;
$$;

-- One new draft version: an uploaded image/PDF already in the deliverable's folder, or a Drive link.
create function private.creator_submit_draft(
  p_deliverable uuid,
  p_storage_path text,
  p_external_url text,
  p_note text
)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cc uuid := private.my_deliverable_cc(p_deliverable);
  v_status public.cc_status;
  v_version int;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_cc is null or not private.creator_can_draft(p_deliverable) then
    raise exception 'not found or not waiting for a draft' using errcode = '42501';
  end if;
  if num_nonnulls(p_storage_path, p_external_url) <> 1 then
    raise exception 'one file or one link required' using errcode = '22023';
  end if;
  if char_length(v_note) > 1000 then
    raise exception 'note too long' using errcode = '22023';
  end if;
  if p_storage_path is not null and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'deliverables' and o.name = p_storage_path
      and o.owner_id = (select auth.uid())::text
  ) then
    raise exception 'file not uploaded' using errcode = '22023';
  end if;

  select d.current_version + 1 into v_version
    from public.deliverables d where d.id = p_deliverable for update;
  if p_storage_path is not null
     and split_part(split_part(p_storage_path, '/', 3), '-', 1) <> v_version::text then
    raise exception 'file version does not match' using errcode = '22023';
  end if;

  -- Type, size and path are checked again by check_deliverable_file.
  insert into public.deliverable_files (deliverable_id, version, storage_path, external_url, kind,
                                        note, uploaded_by)
  values (p_deliverable, v_version, p_storage_path, p_external_url, 'draft', v_note,
          (select auth.uid()));

  update public.deliverables set status = 'submitted' where id = p_deliverable;

  select cc.status into v_status from public.campaign_creators cc where cc.id = v_cc for update;
  if v_status in ('contracted', 'drafting', 'changes_requested') then
    update public.campaign_creators set status = 'draft_submitted' where id = v_cc;
  end if;
  return v_version;
end;
$$;

-- The live post link of an approved deliverable. When every deliverable of the campaign is live,
-- the campaign moves to posted.
create function private.creator_add_post_link(p_deliverable uuid, p_url text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cc uuid := private.my_deliverable_cc(p_deliverable);
  v_url text := btrim(coalesce(p_url, ''));
  v_host text;
begin
  if v_cc is null then
    raise exception 'not found' using errcode = '42501';
  end if;
  v_host := lower(substring(v_url from '^https://([^/?#:@]+)(/|$)'));
  if char_length(v_url) > 500 or v_url ~ '\s' or v_host is null
     or v_host !~ '^(www\.|m\.|vm\.|vt\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch)$'
  then
    raise exception 'post link must be an Instagram, TikTok, YouTube or Facebook link'
      using errcode = '22023';
  end if;
  update public.deliverables
    set published_url = v_url,
        published_at = coalesce(published_at, now()),
        status = 'published'
    where id = p_deliverable and status in ('approved_brand', 'published');
  if not found then
    raise exception 'not approved yet' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.deliverables d
    where d.campaign_creator_id = v_cc and d.status not in ('published', 'cancelled')
  ) then
    update public.campaign_creators set status = 'posted'
      where id = v_cc and status = 'draft_approved';
  end if;
  return v_url;
end;
$$;

revoke all on function private.my_tasks(uuid),
  private.creator_submit_draft(uuid, text, text, text),
  private.creator_add_post_link(uuid, text) from public;
grant execute on function private.my_tasks(uuid),
  private.creator_submit_draft(uuid, text, text, text),
  private.creator_add_post_link(uuid, text) to authenticated;

-- Brand: post links only once live --------------------------------------------------------------

create or replace function private.brand_deliverables(p_project uuid)
returns table (
  id uuid,
  project_id uuid,
  project_title text,
  project_slug text,
  kind text,
  title text,
  platform public.platform,
  scheduled_for timestamptz,
  caption text,
  due_date date,
  status text,
  current_version int,
  published_url text,
  published_at timestamptz,
  brand_feedback text,
  reviewed_at timestamptz,
  updated_at timestamptz,
  files jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.project_id, p.title, p.slug, d.kind, d.title, d.platform, d.scheduled_for,
         d.caption, d.due_date, d.status, d.current_version,
         case when d.status = 'published' then d.published_url end,
         case when d.status = 'published' then d.published_at end,
         d.brand_feedback, d.reviewed_at, d.updated_at,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', f.id, 'version', f.version, 'kind', f.kind, 'storage_path', f.storage_path,
             'external_url', f.external_url, 'mime', f.mime,
             'created_at', f.created_at) order by f.version desc, f.created_at desc)
           from public.deliverable_files f
           where f.deliverable_id = d.id and f.kind in ('preview_watermarked', 'final')
         ), '[]'::jsonb)
  from public.deliverables d
  join public.projects p on p.id = d.project_id
  where (p_project is null or d.project_id = p_project)
    and p.visible_to_brand
    and private.my_role() = 'brand'
    and p.brand_id in (select private.my_brand_ids())
    and d.status in ('sent_to_brand', 'approved_brand', 'published')
  order by coalesce(d.scheduled_for, d.updated_at) desc
  limit 500;
$$;

-- Brand team (read-only in v1) ------------------------------------------------------------------

create function private.brand_team()
returns table (
  brand_name text,
  full_name text,
  member_role text,
  is_me boolean,
  joined_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.name, coalesce(nullif(btrim(pr.full_name), ''), 'Team member'), bm.member_role,
         bm.user_id = (select auth.uid()), bm.created_at
  from public.brand_members bm
  join public.brands b on b.id = bm.brand_id
  join public.profiles pr on pr.id = bm.user_id
  where private.my_role() = 'brand'
    and bm.brand_id in (select private.my_brand_ids())
    and pr.role = 'brand'
  order by b.name, bm.member_role = 'owner' desc, bm.created_at;
$$;

revoke all on function private.brand_team() from public;
grant execute on function private.brand_team() to authenticated;

-- Media kit -------------------------------------------------------------------------------------

create table public.media_kits (
  creator_id uuid primary key references public.creators (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  enabled boolean not null default false,
  display_name text check (char_length(display_name) <= 60),
  headline text check (char_length(headline) <= 160),
  contact_line text check (char_length(contact_line) <= 160),
  show_city boolean not null default true,
  show_niches boolean not null default true,
  show_styles boolean not null default true,
  show_platforms boolean not null default true,
  show_tier boolean not null default true,
  show_followers boolean not null default true,
  show_engagement boolean not null default true,
  show_audience boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (token ~ '^[0-9a-f]{48}$')
);

create trigger set_updated_at before update on public.media_kits
  for each row execute function private.set_updated_at();

alter table public.media_kits enable row level security;
revoke all on table public.media_kits from anon, authenticated;
-- The token is never written by the client: it comes from the default and rotate_media_kit_token().
grant select, delete on table public.media_kits to authenticated;
grant insert (creator_id, enabled, display_name, headline, contact_line, show_city, show_niches,
              show_styles, show_platforms, show_tier, show_followers, show_engagement,
              show_audience)
  on table public.media_kits to authenticated;
grant update (enabled, display_name, headline, contact_line, show_city, show_niches, show_styles,
              show_platforms, show_tier, show_followers, show_engagement, show_audience)
  on table public.media_kits to authenticated;
grant all on table public.media_kits to service_role;

create policy media_kits_select on public.media_kits for select to authenticated
  using ((select private.is_admin()) or creator_id = (select private.my_creator_id()));
create policy media_kits_insert on public.media_kits for insert to authenticated
  with check ((select private.is_admin()) or creator_id = (select private.my_creator_id()));
create policy media_kits_update on public.media_kits for update to authenticated
  using ((select private.is_admin()) or creator_id = (select private.my_creator_id()))
  with check ((select private.is_admin()) or creator_id = (select private.my_creator_id()));
create policy media_kits_delete on public.media_kits for delete to authenticated
  using ((select private.is_admin()) or creator_id = (select private.my_creator_id()));

-- A new token: the old link stops working at once.
create function private.rotate_media_kit_token()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_creator uuid := private.my_creator_id();
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if v_creator is null or private.my_role() is distinct from 'creator'
     or not private.is_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.media_kits (creator_id, token) values (v_creator, v_token)
  on conflict (creator_id) do update set token = excluded.token;
  return v_token;
end;
$$;

-- The public kit. Only fields the creator switched on; never the creator code, ids, handles,
-- campaigns, brands, fees or private data. Phone/email appear only if typed into contact_line.
create function private.public_media_kit(p_token text)
returns table (
  display_name text,
  headline text,
  contact_line text,
  city text,
  niches text[],
  content_styles text[],
  platforms public.platform[],
  tier text,
  follower_range text,
  engagement_rate numeric,
  audience_women_pct int,
  audience_top_cities text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select k.display_name, k.headline, k.contact_line,
         case when k.show_city then c.city end,
         case when k.show_niches then c.niches end,
         case when k.show_styles then c.content_styles end,
         case when k.show_platforms then c.platforms end,
         case when k.show_tier then c.tier end,
         case when k.show_followers then c.follower_range end,
         case when k.show_engagement then c.engagement_rate end,
         case when k.show_audience then c.audience_women_pct end,
         case when k.show_audience then c.audience_top_cities end
  from public.media_kits k
  join public.creators c on c.id = k.creator_id
  where p_token ~ '^[0-9a-f]{48}$'
    and k.token = p_token
    and k.enabled
    and c.status = 'active';
$$;

revoke all on function private.rotate_media_kit_token(), private.public_media_kit(text)
  from public;
grant execute on function private.rotate_media_kit_token() to authenticated;
-- The public kit is read without a login: anon may run this one private function, nothing else.
grant usage on schema private to anon;
grant execute on function private.public_media_kit(text) to anon, authenticated;

-- Public wrappers (security invoker) ------------------------------------------------------------

create function public.my_tasks(p_cc uuid default null)
returns table (
  id uuid,
  cc_id uuid,
  project_title text,
  brand_name text,
  kind text,
  title text,
  platform public.platform,
  due_date date,
  scheduled_for timestamptz,
  caption text,
  status text,
  current_version int,
  creator_feedback text,
  published_url text,
  published_at timestamptz,
  can_upload boolean,
  can_post boolean,
  files jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_tasks(p_cc); $$;

create function public.creator_submit_draft(
  p_deliverable uuid,
  p_storage_path text default null,
  p_external_url text default null,
  p_note text default null
)
returns int
language sql
volatile
security invoker
set search_path = ''
as $$ select private.creator_submit_draft(p_deliverable, p_storage_path, p_external_url, p_note); $$;

create function public.creator_add_post_link(p_deliverable uuid, p_url text)
returns text
language sql
volatile
security invoker
set search_path = ''
as $$ select private.creator_add_post_link(p_deliverable, p_url); $$;

create function public.brand_team()
returns table (
  brand_name text,
  full_name text,
  member_role text,
  is_me boolean,
  joined_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.brand_team(); $$;

create function public.rotate_media_kit_token()
returns text
language sql
volatile
security invoker
set search_path = ''
as $$ select private.rotate_media_kit_token(); $$;

create function public.public_media_kit(p_token text)
returns table (
  display_name text,
  headline text,
  contact_line text,
  city text,
  niches text[],
  content_styles text[],
  platforms public.platform[],
  tier text,
  follower_range text,
  engagement_rate numeric,
  audience_women_pct int,
  audience_top_cities text[]
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.public_media_kit(p_token); $$;

revoke all on function public.my_tasks(uuid),
  public.creator_submit_draft(uuid, text, text, text),
  public.creator_add_post_link(uuid, text), public.brand_team(),
  public.rotate_media_kit_token(), public.public_media_kit(text) from public, anon;
grant execute on function public.my_tasks(uuid),
  public.creator_submit_draft(uuid, text, text, text),
  public.creator_add_post_link(uuid, text), public.brand_team(),
  public.rotate_media_kit_token(), public.public_media_kit(text) to authenticated;
grant execute on function public.public_media_kit(text) to anon;
