-- Pagination everywhere (keyset, never offset). Additive only: the old list RPCs stay as they are
-- (the deployed app still calls them); the client moves to the *_page functions below.
-- * Every *_page RPC takes (p_cursor jsonb, p_limit int); the limit is clamped to 1..100 on the
--   server. The cursor is the sort key of the last row the client has (returned as sort_* columns).
-- * Each page RPC repeats the exact access checks of the RPC it pages (same joins, same
--   my_role()/my_brand_ids()/my_creator_id()/is_admin() conditions, same columns). Nothing here
--   widens what a brand or a creator can read.
-- * Table lists (leads, applications, brands, creators, projects, deliverables) page through
--   PostgREST filters, so their RLS is untouched; this migration only adds indexes for them.

-- Indexes for table lists ----------------------------------------------------------------------

create extension if not exists pg_trgm with schema extensions;

create index leads_created_id_idx on public.leads (created_at desc, id desc);
create index leads_status_created_id_idx on public.leads (status, created_at desc, id desc);
create index leads_source_created_id_idx on public.leads (source, created_at desc, id desc);
create index leads_service_created_id_idx on public.leads (service_key, created_at desc, id desc);

create index creator_applications_created_id_idx
  on public.creator_applications (created_at desc, id desc);
create index creator_applications_status_created_id_idx
  on public.creator_applications (status, created_at desc, id desc);

create index brands_name_id_idx on public.brands (name, id);
create index brands_status_name_id_idx on public.brands (status, name, id);
create index brands_name_trgm_idx on public.brands using gin (name extensions.gin_trgm_ops);
create index brands_city_trgm_idx on public.brands using gin (city extensions.gin_trgm_ops);

create index creators_code_id_idx on public.creators (code, id);
create index creators_niches_idx on public.creators using gin (niches);
create index creators_platforms_idx on public.creators using gin (platforms);

create index projects_list_idx on public.projects (updated_at desc, id desc)
  where archived_at is null;
create index projects_service_list_idx on public.projects (service_key, updated_at desc, id desc)
  where archived_at is null;
create index projects_brand_list_idx on public.projects (brand_id, updated_at desc, id desc)
  where archived_at is null;

-- Admin deliverables are listed "scheduled first, unscheduled last": PostgREST cannot order by an
-- expression, so the sort key is a stored generated column.
alter table public.deliverables
  add column list_at timestamptz generated always as
    (coalesce(scheduled_for, 'infinity'::timestamptz)) stored;
create index deliverables_project_list_idx
  on public.deliverables (project_id, list_at, created_at, id);
create index deliverables_brand_list_idx
  on public.deliverables (project_id, (coalesce(scheduled_for, updated_at)) desc, id desc);

-- Indexes for RPC lists
create index messages_thread_keyset_idx on public.messages (thread_id, created_at desc, id desc);
create index threads_sort_idx on public.threads ((coalesce(last_message_at, created_at)) desc, id desc);
create index campaign_creators_creator_invited_idx
  on public.campaign_creators (creator_id, (coalesce(invited_at, '-infinity'::timestamptz)) desc, id desc);
create index profiles_pending_created_idx on public.profiles (created_at, id)
  where status = 'pending';

-- Messages ------------------------------------------------------------------------------------------

-- One page of the caller's threads (list_threads() rules), newest activity first.
-- p_filter: all | brand_admin | creator_admin | unread. p_search: admin only (brand name, creator
-- code/name, subject, project title). p_thread: just that thread (the open conversation's header).
create function private.list_threads_page(
  p_filter text,
  p_search text,
  p_thread uuid,
  p_cursor jsonb,
  p_limit int
)
returns table (
  id uuid,
  kind text,
  brand_id uuid,
  creator_id uuid,
  project_id uuid,
  title text,
  subtitle text,
  archived boolean,
  last_message_at timestamptz,
  last_body text,
  last_from_me boolean,
  unread int,
  sort_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.kind,
         case when private.is_admin() then t.brand_id end,
         case when private.is_admin() then t.creator_id end,
         t.project_id,
         case
           when not private.is_admin() then 'Mira team'
           when t.kind = 'brand_admin' then b.name
           else c.code || coalesce(' · ' || nullif(pr.full_name, ''), '')
         end,
         coalesce(t.subject, p.title),
         t.archived, t.last_message_at,
         lm.body_preview, lm.from_me,
         u.n,
         coalesce(t.last_message_at, t.created_at)
  from public.threads t
  left join public.brands b on b.id = t.brand_id
  left join public.creators c on c.id = t.creator_id
  left join public.profiles pr on pr.id = c.user_id
  left join public.projects p on p.id = t.project_id
  left join public.thread_reads r on r.thread_id = t.id and r.user_id = (select auth.uid())
  left join lateral (
    select case when btrim(m.body) = '' then 'Attachment' else left(m.body, 140) end as body_preview,
           m.sender_id = (select auth.uid()) as from_me
    from public.messages m where m.thread_id = t.id
    order by m.created_at desc limit 1
  ) lm on true
  cross join lateral (
    select count(*)::int as n from public.messages m
    where m.thread_id = t.id
      and m.sender_id is distinct from (select auth.uid())
      and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz)
  ) u
  where private.is_thread_party(t.kind, t.brand_id, t.creator_id)
    and (p_thread is null or t.id = p_thread)
    and (coalesce(p_filter, 'all') in ('all', 'unread') or t.kind = p_filter)
    and (coalesce(p_filter, 'all') <> 'unread' or u.n > 0)
    and (
      nullif(btrim(p_search), '') is null
      or not private.is_admin()
      or concat_ws(' ', b.name, c.code, pr.full_name, t.subject, p.title)
         ilike '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
    and (
      p_cursor is null
      or (coalesce(t.last_message_at, t.created_at), t.id)
         < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid)
    )
  order by coalesce(t.last_message_at, t.created_at) desc, t.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- One page of a thread (thread_messages() rules), returned oldest first.
-- p_cursor {at,id}: the page before that message (scrolling up). p_after {at,id}: messages after
-- it (polling). Neither: the latest page.
create function private.thread_messages_page(
  p_thread uuid,
  p_cursor jsonb,
  p_after jsonb,
  p_limit int
)
returns table (
  id uuid,
  body text,
  attachments jsonb,
  was_masked boolean,
  created_at timestamptz,
  is_me boolean,
  from_mira boolean,
  sender_label text,
  original_body text
)
language sql
stable
security definer
set search_path = ''
as $$
  with page as (
    -- Older (or latest) page: walk the index backwards.
    (select m.id from public.messages m
     where p_after is null
       and m.thread_id = p_thread
       and (p_cursor is null
            or (m.created_at, m.id) < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
     order by m.created_at desc, m.id desc
     limit least(greatest(coalesce(p_limit, 30), 1), 100))
    union all
    -- Newer than the client's last message (polling): walk it forwards.
    (select m.id from public.messages m
     where p_after is not null
       and m.thread_id = p_thread
       and (m.created_at, m.id) > ((p_after->>'at')::timestamptz, (p_after->>'id')::uuid)
     order by m.created_at, m.id
     limit least(greatest(coalesce(p_limit, 30), 1), 100))
  )
  select m.id, m.body, m.attachments, m.was_masked, m.created_at,
         m.sender_id = (select auth.uid()),
         coalesce(sp.role = 'admin', false),
         case
           when m.sender_id = (select auth.uid()) then 'You'
           when sp.role = 'admin' and not private.is_admin() then 'Mira team'
           else coalesce(nullif(sp.full_name, ''), case when sp.role = 'admin' then 'Mira team'
                                                       else 'Member' end)
         end,
         case when private.is_admin() then o.original_body end
  from page
  join public.messages m on m.id = page.id
  left join public.profiles sp on sp.id = m.sender_id
  left join public.message_originals o on o.message_id = m.id
  where private.can_access_thread(p_thread)
  order by m.created_at, m.id;
$$;

-- Creator: campaigns + tasks ---------------------------------------------------------------------

-- One page of the caller's campaigns (my_campaigns() rules), newest invite first, with a summary
-- of their deliverables (count, live count, earliest open draft due date).
create function private.my_campaigns_page(
  p_statuses public.cc_status[],
  p_cc uuid,
  p_cursor jsonb,
  p_limit int
)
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
  responded_at timestamptz,
  task_count int,
  live_count int,
  next_draft_due date,
  sort_at timestamptz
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
         cc.brief_override, cc.invited_at, cc.responded_at,
         ts.task_count, ts.live_count, ts.next_draft_due,
         coalesce(cc.invited_at, '-infinity'::timestamptz)
  from public.campaign_creators cc
  join public.projects p on p.id = cc.project_id
  join public.brands b on b.id = p.brand_id
  cross join lateral (
    select count(*)::int as task_count,
           count(*) filter (where d.status = 'published')::int as live_count,
           min(d.due_date) filter (where private.creator_can_draft(d.id)) as next_draft_due
    from public.deliverables d
    where d.campaign_creator_id = cc.id and d.status <> 'cancelled'
  ) ts
  where cc.creator_id = private.my_creator_id()
    and private.my_role() = 'creator'
    and cc.status not in ('suggested', 'shortlisted', 'brand_approved', 'brand_passed')
    and (p_statuses is null or cc.status = any (p_statuses))
    and (p_cc is null or cc.id = p_cc)
    and (
      p_cursor is null
      or (coalesce(cc.invited_at, '-infinity'::timestamptz), cc.id)
         < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid)
    )
  order by coalesce(cc.invited_at, '-infinity'::timestamptz) desc, cc.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- The campaign to show first on the creator's Home: changes needed, then approved (post it), then
-- the earliest post date. Same rules and columns as my_campaigns_page (sort_at = invited_at key).
create function private.my_current_campaign()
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
  responded_at timestamptz,
  task_count int,
  live_count int,
  next_draft_due date,
  sort_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select x.* from private.my_campaigns_page(
    array['contracted', 'drafting', 'draft_submitted', 'changes_requested',
          'draft_approved']::public.cc_status[],
    null, null, 100) x
  order by case x.status when 'changes_requested' then 0 when 'draft_approved' then 1 else 2 end,
           x.post_by nulls last, x.sort_at desc
  limit 1;
$$;

-- Badge + payments summary for the caller's campaigns.
create function private.my_campaign_totals()
returns table (invited int, pending_count int, pending_fees numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) filter (where cc.status = 'invited')::int,
         count(*) filter (where cc.status in ('contracted', 'drafting', 'draft_submitted',
                                              'changes_requested', 'draft_approved', 'posted',
                                              'reported') and cc.creator_fee is not null)::int,
         coalesce(sum(cc.creator_fee) filter (where cc.status in (
           'contracted', 'drafting', 'draft_submitted', 'changes_requested', 'draft_approved',
           'posted', 'reported')), 0)
  from public.campaign_creators cc
  where cc.creator_id = private.my_creator_id()
    and private.my_role() = 'creator';
$$;

-- One page of the caller's deliverables (my_tasks() rules): due date (none last), then created.
create function private.my_tasks_page(p_cc uuid, p_cursor jsonb, p_limit int)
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
  upload_folder text,
  files jsonb,
  sort_due date,
  sort_at timestamptz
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
         case when private.creator_can_draft(d.id) then d.project_id || '/' || d.id end,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', f.id, 'version', f.version, 'storage_path', f.storage_path,
             'external_url', f.external_url, 'mime', f.mime, 'note', f.note,
             'created_at', f.created_at) order by f.version desc, f.created_at desc)
           from public.deliverable_files f
           where f.deliverable_id = d.id and f.kind = 'draft'
         ), '[]'::jsonb),
         coalesce(d.due_date, 'infinity'::date),
         d.created_at
  from public.deliverables d
  join public.campaign_creators cc on cc.id = d.campaign_creator_id
  join public.projects p on p.id = d.project_id
  join public.brands b on b.id = p.brand_id
  where (p_cc is null or cc.id = p_cc)
    and private.my_deliverable_cc(d.id) = cc.id
    and d.status <> 'cancelled'
    and (
      p_cursor is null
      or (coalesce(d.due_date, 'infinity'::date), d.created_at, d.id)
         > ((p_cursor->>'due')::date, (p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid)
    )
  order by coalesce(d.due_date, 'infinity'::date), d.created_at, d.id
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- Brand -----------------------------------------------------------------------------------------

-- One page of a shortlist (brand_shortlist() rules and columns), by creator code.
create function private.brand_shortlist_page(
  p_project uuid,
  p_statuses public.cc_status[],
  p_cursor jsonb,
  p_limit int
)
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
    and (p_statuses is null or cc.status = any (p_statuses))
    and (p_cursor is null
         or (c.code, cc.id) > ((p_cursor->>'code'), (p_cursor->>'id')::uuid))
  order by c.code, cc.id
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- One page of the brand's deliverables (brand_deliverables() rules and columns), newest first.
-- p_statuses narrows the three statuses a brand may see; it can never add one.
create function private.brand_deliverables_page(
  p_project uuid,
  p_statuses text[],
  p_platform public.platform,
  p_kind text,
  p_cursor jsonb,
  p_limit int
)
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
  files jsonb,
  sort_at timestamptz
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
         ), '[]'::jsonb),
         coalesce(d.scheduled_for, d.updated_at)
  from public.deliverables d
  join public.projects p on p.id = d.project_id
  where (p_project is null or d.project_id = p_project)
    and p.visible_to_brand
    and private.my_role() = 'brand'
    and p.brand_id in (select private.my_brand_ids())
    and d.status in ('sent_to_brand', 'approved_brand', 'published')
    and (p_statuses is null or d.status = any (p_statuses))
    and (p_platform is null or d.platform = p_platform)
    and (p_kind is null or d.kind = p_kind)
    and (
      p_cursor is null
      or (coalesce(d.scheduled_for, d.updated_at), d.id)
         < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid)
    )
  order by coalesce(d.scheduled_for, d.updated_at) desc, d.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- Per project: drafts waiting for the brand and approved/published content (tabs, Home, filters).
create function private.brand_review_counts()
returns table (project_id uuid, project_title text, to_review int, approved int)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.title,
         count(*) filter (where d.status = 'sent_to_brand')::int,
         count(*) filter (where d.status in ('approved_brand', 'published'))::int
  from public.deliverables d
  join public.projects p on p.id = d.project_id
  where p.visible_to_brand
    and private.my_role() = 'brand'
    and p.brand_id in (select private.my_brand_ids())
    and d.status in ('sent_to_brand', 'approved_brand', 'published')
  group by p.id
  order by max(d.updated_at) desc;
$$;

-- Admin -----------------------------------------------------------------------------------------

create function private.admin_pending_accounts_page(p_cursor jsonb, p_limit int)
returns table (
  id uuid,
  role public.app_role,
  full_name text,
  phone text,
  email text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select p.id, p.role, p.full_name, p.phone, u.email::text, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.status = 'pending'
      and (p_cursor is null
           or (p.created_at, p.id) > ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
    order by p.created_at, p.id
    limit least(greatest(coalesce(p_limit, 30), 1), 100);
end;
$$;

revoke all on function
  private.list_threads_page(text, text, uuid, jsonb, int),
  private.thread_messages_page(uuid, jsonb, jsonb, int),
  private.my_campaigns_page(public.cc_status[], uuid, jsonb, int),
  private.my_current_campaign(),
  private.my_campaign_totals(),
  private.my_tasks_page(uuid, jsonb, int),
  private.brand_shortlist_page(uuid, public.cc_status[], jsonb, int),
  private.brand_deliverables_page(uuid, text[], public.platform, text, jsonb, int),
  private.brand_review_counts(),
  private.admin_pending_accounts_page(jsonb, int)
from public;
grant execute on function
  private.list_threads_page(text, text, uuid, jsonb, int),
  private.thread_messages_page(uuid, jsonb, jsonb, int),
  private.my_campaigns_page(public.cc_status[], uuid, jsonb, int),
  private.my_current_campaign(),
  private.my_campaign_totals(),
  private.my_tasks_page(uuid, jsonb, int),
  private.brand_shortlist_page(uuid, public.cc_status[], jsonb, int),
  private.brand_deliverables_page(uuid, text[], public.platform, text, jsonb, int),
  private.brand_review_counts(),
  private.admin_pending_accounts_page(jsonb, int)
to authenticated;

-- Public wrappers (security invoker; the private functions do the checks) -------------------------

create function public.list_threads_page(
  p_filter text default 'all',
  p_search text default null,
  p_thread uuid default null,
  p_cursor jsonb default null,
  p_limit int default 30
)
returns table (
  id uuid, kind text, brand_id uuid, creator_id uuid, project_id uuid, title text, subtitle text,
  archived boolean, last_message_at timestamptz, last_body text, last_from_me boolean, unread int,
  sort_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_threads_page(p_filter, p_search, p_thread, p_cursor, p_limit); $$;

create function public.thread_messages_page(
  p_thread uuid,
  p_cursor jsonb default null,
  p_after jsonb default null,
  p_limit int default 30
)
returns table (
  id uuid, body text, attachments jsonb, was_masked boolean, created_at timestamptz,
  is_me boolean, from_mira boolean, sender_label text, original_body text
)
language sql stable security invoker set search_path = ''
as $$ select * from private.thread_messages_page(p_thread, p_cursor, p_after, p_limit); $$;

create function public.my_campaigns_page(
  p_statuses public.cc_status[] default null,
  p_cc uuid default null,
  p_cursor jsonb default null,
  p_limit int default 30
)
returns table (
  cc_id uuid, project_title text, brand_name text, brand_logo_url text, status public.cc_status,
  creator_fee numeric, deliverables_summary text, post_by date, promo_code text, brief jsonb,
  brief_override text, invited_at timestamptz, responded_at timestamptz, task_count int,
  live_count int, next_draft_due date, sort_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_campaigns_page(p_statuses, p_cc, p_cursor, p_limit); $$;

create function public.my_current_campaign()
returns table (
  cc_id uuid, project_title text, brand_name text, brand_logo_url text, status public.cc_status,
  creator_fee numeric, deliverables_summary text, post_by date, promo_code text, brief jsonb,
  brief_override text, invited_at timestamptz, responded_at timestamptz, task_count int,
  live_count int, next_draft_due date, sort_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_current_campaign(); $$;

create function public.my_campaign_totals()
returns table (invited int, pending_count int, pending_fees numeric)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_campaign_totals(); $$;

create function public.my_tasks_page(
  p_cc uuid default null,
  p_cursor jsonb default null,
  p_limit int default 30
)
returns table (
  id uuid, cc_id uuid, project_title text, brand_name text, kind text, title text,
  platform public.platform, due_date date, scheduled_for timestamptz, caption text, status text,
  current_version int, creator_feedback text, published_url text, published_at timestamptz,
  can_upload boolean, can_post boolean, upload_folder text, files jsonb, sort_due date,
  sort_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_tasks_page(p_cc, p_cursor, p_limit); $$;

create function public.brand_shortlist_page(
  p_project uuid,
  p_statuses public.cc_status[] default null,
  p_cursor jsonb default null,
  p_limit int default 30
)
returns table (
  cc_id uuid, code text, city text, niches text[], tier text, follower_range text,
  engagement_band text, audience_women_pct int, creator_fee numeric, deliverables_summary text,
  post_by date, status public.cc_status, sample_paths text[]
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_shortlist_page(p_project, p_statuses, p_cursor, p_limit); $$;

create function public.brand_deliverables_page(
  p_project uuid default null,
  p_statuses text[] default null,
  p_platform public.platform default null,
  p_kind text default null,
  p_cursor jsonb default null,
  p_limit int default 30
)
returns table (
  id uuid, project_id uuid, project_title text, project_slug text, kind text, title text,
  platform public.platform, scheduled_for timestamptz, caption text, due_date date, status text,
  current_version int, published_url text, published_at timestamptz, brand_feedback text,
  reviewed_at timestamptz, updated_at timestamptz, files jsonb, sort_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  select * from private.brand_deliverables_page(p_project, p_statuses, p_platform, p_kind,
                                                p_cursor, p_limit);
$$;

create function public.brand_review_counts()
returns table (project_id uuid, project_title text, to_review int, approved int)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_review_counts(); $$;

create function public.admin_pending_accounts_page(
  p_cursor jsonb default null,
  p_limit int default 30
)
returns table (
  id uuid, role public.app_role, full_name text, phone text, email text, created_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_pending_accounts_page(p_cursor, p_limit); $$;

revoke all on function
  public.list_threads_page(text, text, uuid, jsonb, int),
  public.thread_messages_page(uuid, jsonb, jsonb, int),
  public.my_campaigns_page(public.cc_status[], uuid, jsonb, int),
  public.my_current_campaign(),
  public.my_campaign_totals(),
  public.my_tasks_page(uuid, jsonb, int),
  public.brand_shortlist_page(uuid, public.cc_status[], jsonb, int),
  public.brand_deliverables_page(uuid, text[], public.platform, text, jsonb, int),
  public.brand_review_counts(),
  public.admin_pending_accounts_page(jsonb, int)
from public, anon;
grant execute on function
  public.list_threads_page(text, text, uuid, jsonb, int),
  public.thread_messages_page(uuid, jsonb, jsonb, int),
  public.my_campaigns_page(public.cc_status[], uuid, jsonb, int),
  public.my_current_campaign(),
  public.my_campaign_totals(),
  public.my_tasks_page(uuid, jsonb, int),
  public.brand_shortlist_page(uuid, public.cc_status[], jsonb, int),
  public.brand_deliverables_page(uuid, text[], public.platform, text, jsonb, int),
  public.brand_review_counts(),
  public.admin_pending_accounts_page(jsonb, int)
to authenticated;
