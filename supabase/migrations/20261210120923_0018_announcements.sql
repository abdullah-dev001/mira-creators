-- 0018_announcements — admin posts to creators / brands / everyone, with one private reply thread
-- per user under each post. Additive only (DEV holds real data).
--   * No table grants for anon or authenticated at all: every read and write goes through the
--     security-definer RPCs below, so admin ids, audience filters and other users' rows can never
--     be selected directly. RLS is still on (admin-only policies) as a second lock.
--   * Audience is resolved at read time from the caller's own profile (role, brand membership,
--     creator city + niche keys). Suspended users match nothing.
--   * A brand/creator sees a post + only their own thread (their replies + Mira's replies to them),
--     never author ids, other threads, counts of other users or names. Mira's replies show as
--     "Mira team" in the app; the RPCs return only from_me.
--   * User replies: P10 masking (originals admin-only), shared 20/min rate limit with messages,
--     max 1000 characters. Notifications only through private.notify().

-- Tables ------------------------------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  link_url text check (char_length(link_url) <= 500 and link_url ~ '^https://[^\s<>"'']+$'),
  image_path text check (image_path ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                                       || '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$')),
  pinned boolean not null default false,
  expires_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished')),
  audience text not null default 'everyone' check (audience in ('creators', 'brands', 'everyone')),
  published_at timestamptz,
  edited_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sort_at timestamptz generated always as (coalesce(published_at, created_at)) stored,
  check (status = 'draft' or published_at is not null)
);

create index announcements_feed_idx on public.announcements (pinned desc, published_at desc, id desc)
  where status = 'published';
create index announcements_admin_idx on public.announcements (sort_at desc, id desc);
create index announcements_created_by_idx on public.announcements (created_by);

-- Optional creator filters (lower-case city names, niche keys as in private.niche_keys).
create table public.announcement_audience (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  kind text not null check (kind in ('city', 'niche')),
  value text not null check (char_length(value) between 1 and 80 and value = lower(btrim(value))),
  primary key (announcement_id, kind, value)
);

-- One private thread per (post, user). Read stamps drive the unread counts on both sides.
create table public.announcement_threads (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  participant_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_reply_at timestamptz not null default now(),
  last_user_reply_at timestamptz,
  last_admin_reply_at timestamptz,
  user_read_at timestamptz,
  admin_read_at timestamptz,
  primary key (announcement_id, participant_id)
);

create index announcement_threads_list_idx
  on public.announcement_threads (announcement_id, last_reply_at desc, participant_id desc);
create index announcement_threads_participant_idx on public.announcement_threads (participant_id);

create table public.announcement_replies (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null,
  participant_id uuid not null,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  was_masked boolean not null default false,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (announcement_id, participant_id)
    references public.announcement_threads (announcement_id, participant_id) on delete cascade
);

create index announcement_replies_thread_idx
  on public.announcement_replies (announcement_id, participant_id, created_at desc, id desc);
create index announcement_replies_author_idx on public.announcement_replies (author_id, created_at);

create table public.announcement_reply_originals (
  reply_id uuid primary key references public.announcement_replies (id) on delete cascade,
  original_body text not null
);

create table public.announcement_seen (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

create index announcement_seen_user_idx on public.announcement_seen (user_id);
create index announcement_seen_list_idx on public.announcement_seen (announcement_id, seen_at desc, user_id desc);

-- RLS: enabled, admin-only policies, and no grants to anon/authenticated (RPC access only) ---------

alter table public.announcements enable row level security;
alter table public.announcement_audience enable row level security;
alter table public.announcement_threads enable row level security;
alter table public.announcement_replies enable row level security;
alter table public.announcement_reply_originals enable row level security;
alter table public.announcement_seen enable row level security;

revoke all on table public.announcements, public.announcement_audience, public.announcement_threads,
  public.announcement_replies, public.announcement_reply_originals, public.announcement_seen
  from public, anon, authenticated;
grant all on table public.announcements, public.announcement_audience, public.announcement_threads,
  public.announcement_replies, public.announcement_reply_originals, public.announcement_seen
  to service_role;

create policy announcements_admin on public.announcements for select to authenticated
  using ((select private.is_admin()));
create policy announcement_audience_admin on public.announcement_audience for select to authenticated
  using ((select private.is_admin()));
create policy announcement_threads_admin on public.announcement_threads for select to authenticated
  using ((select private.is_admin()));
create policy announcement_replies_admin on public.announcement_replies for select to authenticated
  using ((select private.is_admin()));
create policy announcement_reply_originals_admin on public.announcement_reply_originals for select
  to authenticated using ((select private.is_admin()));
create policy announcement_seen_admin on public.announcement_seen for select to authenticated
  using ((select private.is_admin()));

-- Helpers -----------------------------------------------------------------------------------------

-- Is this (active) user in the post's audience? Ignores status/expiry (admin counts drafts too).
create function private.announcement_targets(p_ann uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.announcements a
    join public.profiles p on p.id = p_user and p.status = 'active'
    where a.id = p_ann
      and (
        (p.role = 'brand' and a.audience in ('brands', 'everyone')
         and exists (select 1 from public.brand_members bm where bm.user_id = p.id))
        or
        (p.role = 'creator' and a.audience in ('creators', 'everyone')
         and exists (
           select 1 from public.creators c
           where c.user_id = p.id
             and (not exists (select 1 from public.announcement_audience f
                              where f.announcement_id = a.id and f.kind = 'city')
                  or exists (select 1 from public.announcement_audience f
                             where f.announcement_id = a.id and f.kind = 'city'
                               and f.value = lower(btrim(coalesce(c.city, '')))))
             and (not exists (select 1 from public.announcement_audience f
                              where f.announcement_id = a.id and f.kind = 'niche')
                  or exists (select 1 from public.announcement_audience f
                             where f.announcement_id = a.id and f.kind = 'niche'
                               and f.value = any (private.niche_keys(c.niches))))
         ))
      )
  );
$$;

-- Can the caller read this post as a user? Published, not expired, caller active and in audience.
-- Admin: every published, unexpired post (feed preview).
create function private.announcement_visible(p_ann uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.announcements a
    where a.id = p_ann and a.status = 'published'
      and (a.expires_at is null or a.expires_at > now())
      and private.is_active()
      and (private.is_admin() or private.announcement_targets(a.id, (select auth.uid())))
  );
$$;

-- Every active user the post targets (admin counts, seen list, notifications).
create function private.announcement_audience_ids(p_ann uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profiles p
  where p.status = 'active' and p.role in ('brand', 'creator')
    and private.announcement_targets(p_ann, p.id);
$$;

-- Admin-only label: "Ayesha · Brand name" / "LH-08 · Ayesha".
create function private.announcement_person_label(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.role = 'creator' then
      coalesce((select c.code from public.creators c where c.user_id = p.id limit 1), 'Creator')
      || coalesce(' · ' || nullif(btrim(p.full_name), ''), '')
    when p.role = 'brand' then
      coalesce(nullif(btrim(p.full_name), ''), 'Brand member')
      || coalesce(' · ' || (select string_agg(b.name, ', ' order by b.name)
                            from public.brand_members bm join public.brands b on b.id = bm.brand_id
                            where bm.user_id = p.id), '')
    else coalesce(nullif(btrim(p.full_name), ''), 'Mira team')
  end
  from public.profiles p where p.id = p_user;
$$;

create function private.announcement_link(p_role public.app_role, p_ann uuid)
returns text
language sql
stable
set search_path = ''
as $$ select '/app/' || p_role::text || '/announcements/' || p_ann::text; $$;

-- Tell the post's audience (each role gets its own link). p_merge refreshes an unread one.
create function private.announcement_notify(p_ann uuid, p_updated boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_body text;
  v_title text := case when p_updated then 'Updated announcement from Mira'
                       else 'New announcement from Mira' end;
  v_role public.app_role;
begin
  select left(regexp_replace(a.body, '\s+', ' ', 'g'), 140) into v_body
  from public.announcements a where a.id = p_ann;
  foreach v_role in array array['brand', 'creator']::public.app_role[] loop
    perform private.notify(
      (select coalesce(array_agg(u.id), '{}') from private.announcement_audience_ids(p_ann) as u(id)
       join public.profiles p on p.id = u.id where p.role = v_role),
      'announcement', v_title, v_body, private.announcement_link(v_role, p_ann), true);
  end loop;
end;
$$;

-- Same 20-a-minute budget as messages (P10), shared, so replies cannot be used to get around it.
create function private.check_reply_rate(p_uid uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('message-rate:' || p_uid::text, 0));
  if (select count(*) from public.messages m
      where m.sender_id = p_uid and m.created_at > now() - interval '1 minute')
     + (select count(*) from public.announcement_replies r
        where r.author_id = p_uid and r.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'MESSAGE_RATE_LIMIT' using errcode = 'P0001',
      hint = 'At most 20 messages a minute.';
  end if;
end;
$$;

-- User RPCs ---------------------------------------------------------------------------------------

-- Feed: pinned first, then newest. Cursor {pinned, at, id}.
create function private.announcement_feed_page(p_id uuid, p_cursor jsonb, p_limit int)
returns table (
  id uuid,
  body text,
  link_url text,
  image_path text,
  pinned boolean,
  published_at timestamptz,
  edited_at timestamptz,
  expires_at timestamptz,
  seen boolean,
  unread_replies int,
  has_thread boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.body, a.link_url, a.image_path, a.pinned, a.published_at, a.edited_at,
         a.expires_at, s.user_id is not null, coalesce(u.n, 0), t.participant_id is not null
  from public.announcements a
  left join public.announcement_seen s
    on s.announcement_id = a.id and s.user_id = (select auth.uid())
  left join public.announcement_threads t
    on t.announcement_id = a.id and t.participant_id = (select auth.uid())
  left join lateral (
    select count(*)::int as n from public.announcement_replies r
    where r.announcement_id = a.id and r.participant_id = (select auth.uid())
      and r.author_id is distinct from (select auth.uid()) and r.hidden_at is null
      and r.created_at > coalesce(t.user_read_at, '-infinity'::timestamptz)
  ) u on true
  where a.status = 'published'
    and (a.expires_at is null or a.expires_at > now())
    and private.is_active()
    and (private.is_admin() or private.announcement_targets(a.id, (select auth.uid())))
    and (p_id is null or a.id = p_id)
    and (p_cursor is null
         or (a.pinned::int, a.published_at, a.id)
            < ((p_cursor ->> 'pinned')::boolean::int, (p_cursor ->> 'at')::timestamptz,
               (p_cursor ->> 'id')::uuid))
  order by a.pinned desc, a.published_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- Home card: the newest unseen / unread post, else the newest pinned one.
create function private.announcement_home_card()
returns table (
  id uuid,
  body text,
  link_url text,
  image_path text,
  pinned boolean,
  published_at timestamptz,
  edited_at timestamptz,
  expires_at timestamptz,
  seen boolean,
  unread_replies int,
  has_thread boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select f.* from private.announcement_feed_page(null, null, 100) f
  where not f.seen or f.unread_replies > 0 or f.pinned
  order by (not f.seen or f.unread_replies > 0) desc, f.pinned desc, f.published_at desc, f.id desc
  limit 1;
$$;

-- The caller's own thread under a post, newest first. Cursor {at, id}. Never author ids.
create function private.announcement_my_thread_page(p_ann uuid, p_cursor jsonb, p_limit int)
returns table (id uuid, body text, from_me boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.body, r.author_id = (select auth.uid()), r.created_at
  from public.announcement_replies r
  where r.announcement_id = p_ann
    and r.participant_id = (select auth.uid())
    and r.hidden_at is null
    and private.announcement_visible(p_ann)
    and (p_cursor is null
         or (r.created_at, r.id) < ((p_cursor ->> 'at')::timestamptz, (p_cursor ->> 'id')::uuid))
  order by r.created_at desc, r.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

create function private.announcement_reply(p_ann uuid, p_body text)
returns table (id uuid, body text, from_me boolean, created_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''));
  v_masked text;
  v_id uuid := gen_random_uuid();
  v_at timestamptz := clock_timestamp();
begin
  if v_uid is null or private.is_admin() or not private.announcement_visible(p_ann) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_body = '' then
    raise exception 'empty reply' using errcode = '23514';
  end if;
  if char_length(v_body) > 1000 then
    raise exception 'MESSAGE_TOO_LONG' using errcode = 'P0001',
      hint = 'Replies can be up to 1000 characters.';
  end if;
  perform private.check_reply_rate(v_uid);

  v_masked := private.mask_contact_text(v_body);

  insert into public.announcement_threads as t
    (announcement_id, participant_id, created_at, last_reply_at, last_user_reply_at, user_read_at)
  values (p_ann, v_uid, v_at, v_at, v_at, v_at)
  on conflict (announcement_id, participant_id) do update
    set last_reply_at = v_at, last_user_reply_at = v_at, user_read_at = v_at;

  insert into public.announcement_replies
    (id, announcement_id, participant_id, author_id, body, was_masked, created_at)
  values (v_id, p_ann, v_uid, v_uid, v_masked, v_masked is distinct from v_body, v_at);
  if v_masked is distinct from v_body then
    insert into public.announcement_reply_originals (reply_id, original_body) values (v_id, v_body);
  end if;

  insert into public.announcement_seen (announcement_id, user_id, seen_at)
  values (p_ann, v_uid, v_at) on conflict do nothing;

  perform private.notify(
    private.active_admin_ids(), 'announcement_reply', 'Reply to an announcement',
    private.announcement_person_label(v_uid) || ': ' || left(regexp_replace(v_masked, '\s+', ' ', 'g'), 140),
    private.announcement_link('admin', p_ann) || '?user=' || v_uid::text, true);

  return query select v_id, v_masked, true, v_at;
end;
$$;

-- Opening the feed marks the posts on screen as seen (own rows only, visible posts only).
create function private.announcement_mark_seen(p_ids uuid[])
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  if (select auth.uid()) is null or private.is_admin() or cardinality(coalesce(p_ids, '{}')) > 100 then
    return 0;
  end if;
  insert into public.announcement_seen (announcement_id, user_id, seen_at)
  select distinct i, (select auth.uid()), clock_timestamp()
  from unnest(p_ids) as i
  where private.announcement_visible(i)
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Opening a post: seen + own thread read.
create function private.announcement_mark_read(p_ann uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or private.is_admin() or not private.announcement_visible(p_ann) then
    return;
  end if;
  insert into public.announcement_seen (announcement_id, user_id, seen_at)
  values (p_ann, (select auth.uid()), clock_timestamp()) on conflict do nothing;
  update public.announcement_threads t set user_read_at = clock_timestamp()
  where t.announcement_id = p_ann and t.participant_id = (select auth.uid());
end;
$$;

-- Admin RPCs --------------------------------------------------------------------------------------

-- Admin list (p_id = one post). Status: all | draft | published (live) | unpublished | expired.
create function private.admin_announcements_page(p_id uuid, p_status text, p_cursor jsonb, p_limit int)
returns table (
  id uuid,
  body text,
  link_url text,
  image_path text,
  pinned boolean,
  status text,
  audience text,
  cities text[],
  niches text[],
  expires_at timestamptz,
  published_at timestamptz,
  edited_at timestamptz,
  created_at timestamptz,
  sort_at timestamptz,
  seen_count int,
  thread_count int,
  unread_threads int
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.body, a.link_url, a.image_path, a.pinned, a.status, a.audience,
         coalesce((select array_agg(f.value order by f.value) from public.announcement_audience f
                   where f.announcement_id = a.id and f.kind = 'city'), '{}'),
         coalesce((select array_agg(f.value order by f.value) from public.announcement_audience f
                   where f.announcement_id = a.id and f.kind = 'niche'), '{}'),
         a.expires_at, a.published_at, a.edited_at, a.created_at, a.sort_at,
         (select count(*)::int from public.announcement_seen s where s.announcement_id = a.id),
         (select count(*)::int from public.announcement_threads t where t.announcement_id = a.id),
         (select count(*)::int from public.announcement_threads t
          where t.announcement_id = a.id
            and t.last_user_reply_at > coalesce(t.admin_read_at, '-infinity'::timestamptz))
  from public.announcements a
  where private.is_admin()
    and (p_id is null or a.id = p_id)
    and case coalesce(p_status, 'all')
          when 'draft' then a.status = 'draft'
          when 'published' then a.status = 'published' and (a.expires_at is null or a.expires_at > now())
          when 'unpublished' then a.status = 'unpublished'
          when 'expired' then a.status = 'published' and a.expires_at <= now()
          else true end
    and (p_cursor is null
         or (a.sort_at, a.id) < ((p_cursor ->> 'at')::timestamptz, (p_cursor ->> 'id')::uuid))
  order by a.sort_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

create function private.admin_announcement_stats(p_ann uuid)
returns table (audience int, seen int, threads int, unread_threads int)
language sql
stable
security definer
set search_path = ''
as $$
  with aud as (select u.id from private.announcement_audience_ids(p_ann) as u(id))
  select (select count(*)::int from aud),
         (select count(*)::int from public.announcement_seen s
          where s.announcement_id = p_ann and s.user_id in (select aud.id from aud)),
         (select count(*)::int from public.announcement_threads t where t.announcement_id = p_ann),
         (select count(*)::int from public.announcement_threads t
          where t.announcement_id = p_ann
            and t.last_user_reply_at > coalesce(t.admin_read_at, '-infinity'::timestamptz))
  where private.is_admin();
$$;

-- Create (p_id unknown) or edit. p_id comes from the client so the image can be uploaded first.
create function private.admin_announcement_save(
  p_id uuid,
  p_body text,
  p_link_url text,
  p_image_path text,
  p_pinned boolean,
  p_expires_at timestamptz,
  p_audience text,
  p_cities text[],
  p_niches text[],
  p_notify_again boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.announcements;
  v_link text := nullif(btrim(coalesce(p_link_url, '')), '');
  v_cities text[];
  v_niches text[];
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_id is null then
    raise exception 'id required' using errcode = '22023';
  end if;
  if cardinality(coalesce(p_cities, '{}')) > 30 or cardinality(coalesce(p_niches, '{}')) > 30 then
    raise exception 'too many filters' using errcode = '22023';
  end if;
  if p_image_path is not null and (
       split_part(p_image_path, '/', 1) <> p_id::text
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'announcement-images' and o.name = p_image_path)) then
    raise exception 'image not uploaded' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct v), '{}') into v_cities
  from unnest(coalesce(p_cities, '{}')) as x, lateral (select lower(btrim(x)) as v) l
  where v <> '';
  select coalesce(array_agg(distinct v), '{}') into v_niches
  from unnest(coalesce(p_niches, '{}')) as x, lateral (select lower(btrim(x)) as v) l
  where v <> '';
  if p_audience = 'brands' then
    v_cities := '{}';
    v_niches := '{}';
  end if;

  select * into v_old from public.announcements a where a.id = p_id for update;
  if v_old.id is null then
    insert into public.announcements
      (id, body, link_url, image_path, pinned, expires_at, audience, created_by)
    values (p_id, btrim(p_body), v_link, p_image_path, coalesce(p_pinned, false), p_expires_at,
            p_audience, (select auth.uid()));
  else
    update public.announcements a
      set body = btrim(p_body), link_url = v_link, image_path = p_image_path,
          pinned = coalesce(p_pinned, false), expires_at = p_expires_at, audience = p_audience,
          updated_at = now(),
          edited_at = case when a.status = 'published' then now() else a.edited_at end
      where a.id = p_id;
  end if;

  delete from public.announcement_audience f where f.announcement_id = p_id;
  insert into public.announcement_audience (announcement_id, kind, value)
  select p_id, 'city', v from unnest(v_cities) as v
  union all
  select p_id, 'niche', v from unnest(v_niches) as v;

  if coalesce(p_notify_again, false) and v_old.status = 'published'
     and (p_expires_at is null or p_expires_at > now()) then
    perform private.announcement_notify(p_id, true);
  end if;
  return p_id;
end;
$$;

-- Publish / unpublish. The first publish tells the audience; later re-publishing does not.
create function private.admin_announcement_set_status(p_ann uuid, p_status text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.announcements;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_status not in ('published', 'unpublished') then
    raise exception 'bad status' using errcode = '22023';
  end if;
  select * into v_old from public.announcements a where a.id = p_ann for update;
  if v_old.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_status = 'published' and v_old.expires_at is not null and v_old.expires_at <= now() then
    raise exception 'ANNOUNCEMENT_EXPIRED' using errcode = 'P0001',
      hint = 'Change or clear the expiry date first.';
  end if;
  if p_status = 'unpublished' and v_old.status = 'draft' then
    raise exception 'draft is not published' using errcode = '22023';
  end if;
  update public.announcements a
    set status = p_status, updated_at = now(),
        published_at = coalesce(a.published_at, case when p_status = 'published' then now() end)
    where a.id = p_ann;
  if p_status = 'published' and v_old.published_at is null then
    perform private.announcement_notify(p_ann, false);
  end if;
end;
$$;

-- Threads under a post, newest reply first. Filter: all | unread. Cursor {at, id}.
create function private.admin_announcement_threads_page(
  p_ann uuid, p_filter text, p_cursor jsonb, p_limit int
)
returns table (
  participant_id uuid,
  label text,
  role text,
  last_reply_at timestamptz,
  last_body text,
  last_from_admin boolean,
  unread boolean,
  reply_count int
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.participant_id, private.announcement_person_label(t.participant_id), p.role::text,
         t.last_reply_at, lr.body, lr.from_admin,
         t.last_user_reply_at > coalesce(t.admin_read_at, '-infinity'::timestamptz),
         (select count(*)::int from public.announcement_replies r
          where r.announcement_id = t.announcement_id and r.participant_id = t.participant_id)
  from public.announcement_threads t
  join public.profiles p on p.id = t.participant_id
  left join lateral (
    select left(r.body, 140) as body, r.author_id is distinct from t.participant_id as from_admin
    from public.announcement_replies r
    where r.announcement_id = t.announcement_id and r.participant_id = t.participant_id
    order by r.created_at desc, r.id desc limit 1
  ) lr on true
  where private.is_admin()
    and t.announcement_id = p_ann
    and (coalesce(p_filter, 'all') <> 'unread'
         or t.last_user_reply_at > coalesce(t.admin_read_at, '-infinity'::timestamptz))
    and (p_cursor is null
         or (t.last_reply_at, t.participant_id)
            < ((p_cursor ->> 'at')::timestamptz, (p_cursor ->> 'id')::uuid))
  order by t.last_reply_at desc, t.participant_id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- One user's thread (admin), newest first, with masked originals and hidden replies.
create function private.admin_announcement_thread_page(
  p_ann uuid, p_participant uuid, p_cursor jsonb, p_limit int
)
returns table (
  id uuid,
  body text,
  original_body text,
  was_masked boolean,
  from_admin boolean,
  author_label text,
  hidden boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.body, o.original_body, r.was_masked,
         r.author_id is distinct from r.participant_id,
         case when r.author_id is distinct from r.participant_id
              then coalesce(nullif(btrim(ap.full_name), ''), 'Mira team') end,
         r.hidden_at is not null, r.created_at
  from public.announcement_replies r
  left join public.announcement_reply_originals o on o.reply_id = r.id
  left join public.profiles ap on ap.id = r.author_id
  where private.is_admin()
    and r.announcement_id = p_ann and r.participant_id = p_participant
    and (p_cursor is null
         or (r.created_at, r.id) < ((p_cursor ->> 'at')::timestamptz, (p_cursor ->> 'id')::uuid))
  order by r.created_at desc, r.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

create function private.admin_announcement_mark_read(p_ann uuid, p_participant uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcement_threads t set admin_read_at = clock_timestamp()
  where t.announcement_id = p_ann and t.participant_id = p_participant;
end;
$$;

-- Admin answers inside one user's thread (starting it if needed). Only that user sees it.
create function private.admin_announcement_reply(p_ann uuid, p_participant uuid, p_body text)
returns table (id uuid, created_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid := gen_random_uuid();
  v_at timestamptz := clock_timestamp();
  v_role public.app_role;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_body = '' then
    raise exception 'empty reply' using errcode = '23514';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'MESSAGE_TOO_LONG' using errcode = 'P0001',
      hint = 'Replies can be up to 2000 characters.';
  end if;
  if not exists (select 1 from public.announcements a where a.id = p_ann and a.status = 'published')
     or not private.announcement_targets(p_ann, p_participant) then
    raise exception 'this person is not in the post''s audience' using errcode = '22023';
  end if;
  select p.role into v_role from public.profiles p where p.id = p_participant;

  insert into public.announcement_threads as t
    (announcement_id, participant_id, created_at, last_reply_at, last_admin_reply_at, admin_read_at)
  values (p_ann, p_participant, v_at, v_at, v_at, v_at)
  on conflict (announcement_id, participant_id) do update
    set last_reply_at = v_at, last_admin_reply_at = v_at, admin_read_at = v_at;

  insert into public.announcement_replies
    (id, announcement_id, participant_id, author_id, body, created_at)
  values (v_id, p_ann, p_participant, v_uid, v_body, v_at);

  perform private.notify(
    array[p_participant], 'announcement_reply', 'Mira replied to you',
    left(regexp_replace(v_body, '\s+', ' ', 'g'), 140),
    private.announcement_link(v_role, p_ann), true);

  return query select v_id, v_at;
end;
$$;

create function private.admin_announcement_hide_reply(p_reply uuid, p_hidden boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.announcement_replies r
    set hidden_at = case when p_hidden then coalesce(r.hidden_at, now()) end
    where r.id = p_reply;
end;
$$;

-- Seen by / not seen yet (admin). Seen: newest first, cursor {at, id}. Unseen: by name, {label, id}.
create function private.admin_announcement_seen_page(
  p_ann uuid, p_filter text, p_cursor jsonb, p_limit int
)
returns table (user_id uuid, label text, role text, seen_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with people as (
    select u.id as user_id, coalesce(private.announcement_person_label(u.id), '') as label,
           p.role::text as role, s.seen_at
    from private.announcement_audience_ids(p_ann) as u(id)
    join public.profiles p on p.id = u.id
    left join public.announcement_seen s on s.announcement_id = p_ann and s.user_id = u.id
    where private.is_admin()
  )
  select x.user_id, x.label, x.role, x.seen_at
  from people x
  where case when coalesce(p_filter, 'seen') = 'unseen'
          then x.seen_at is null
               and (p_cursor is null
                    or (x.label, x.user_id) > (p_cursor ->> 'label', (p_cursor ->> 'id')::uuid))
          else x.seen_at is not null
               and (p_cursor is null
                    or (x.seen_at, x.user_id) < ((p_cursor ->> 'at')::timestamptz, (p_cursor ->> 'id')::uuid))
        end
  order by case when coalesce(p_filter, 'seen') = 'unseen' then x.label end asc,
           case when coalesce(p_filter, 'seen') = 'unseen' then x.user_id end asc,
           x.seen_at desc, x.user_id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- Badges ------------------------------------------------------------------------------------------
-- my_badges() gains unread_announcements (a new column needs drop + create). Users: unseen visible
-- posts + own threads with an unread Mira reply. Admin: threads with an unread user reply.

drop function public.my_badges();
drop function private.my_badges();

create function private.my_badges()
returns table (approvals int, invites int, unread_messages int, unread_notifications int,
               unread_announcements int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when private.my_role() = 'brand'
         then (coalesce((select sum(s.pending) from private.brand_shortlist_projects() s), 0)
               + coalesce((select sum(r.to_review) from private.brand_review_counts() r), 0))::int
         else 0 end,
    case when private.my_role() = 'creator'
         then coalesce((select t.invited from private.my_campaign_totals() t), 0)
         else 0 end,
    coalesce((select u.unread_messages from private.my_unread_counts() u), 0),
    (select count(*)::int from public.notifications n
     where n.user_id = (select auth.uid()) and n.read_at is null),
    case when private.is_admin()
         then (select count(*)::int from public.announcement_threads t
               where t.last_user_reply_at > coalesce(t.admin_read_at, '-infinity'::timestamptz))
         else (select count(*)::int from public.announcements a
               where a.status = 'published' and (a.expires_at is null or a.expires_at > now())
                 and not exists (select 1 from public.announcement_seen s
                                 where s.announcement_id = a.id and s.user_id = (select auth.uid()))
                 and private.announcement_targets(a.id, (select auth.uid())))
              + (select count(*)::int from public.announcement_threads t
                 join public.announcements a on a.id = t.announcement_id
                 where t.participant_id = (select auth.uid())
                   and a.status = 'published' and (a.expires_at is null or a.expires_at > now())
                   and t.last_admin_reply_at > coalesce(t.user_read_at, '-infinity'::timestamptz))
    end
  where private.is_active();
$$;

-- Storage -----------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('announcement-images', 'announcement-images', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Admin: any object. Others: only the current image of a post they can see.
create function private.can_read_announcement_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin()
      or exists (select 1 from public.announcements a
                 where a.image_path = p_name and private.announcement_visible(a.id));
$$;

create policy announcement_images_select on storage.objects for select to authenticated
  using (bucket_id = 'announcement-images' and (select private.can_read_announcement_object(name)));
create policy announcement_images_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'announcement-images'
    and (select private.is_admin())
    and name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                || '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$')
  );
create policy announcement_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'announcement-images' and (select private.is_admin()));

-- Grants on private functions --------------------------------------------------------------------

revoke all on function
  private.announcement_targets(uuid, uuid),
  private.announcement_visible(uuid),
  private.announcement_audience_ids(uuid),
  private.announcement_person_label(uuid),
  private.announcement_link(public.app_role, uuid),
  private.announcement_notify(uuid, boolean),
  private.check_reply_rate(uuid),
  private.announcement_feed_page(uuid, jsonb, int),
  private.announcement_home_card(),
  private.announcement_my_thread_page(uuid, jsonb, int),
  private.announcement_reply(uuid, text),
  private.announcement_mark_seen(uuid[]),
  private.announcement_mark_read(uuid),
  private.admin_announcements_page(uuid, text, jsonb, int),
  private.admin_announcement_stats(uuid),
  private.admin_announcement_save(uuid, text, text, text, boolean, timestamptz, text, text[], text[], boolean),
  private.admin_announcement_set_status(uuid, text),
  private.admin_announcement_threads_page(uuid, text, jsonb, int),
  private.admin_announcement_thread_page(uuid, uuid, jsonb, int),
  private.admin_announcement_mark_read(uuid, uuid),
  private.admin_announcement_reply(uuid, uuid, text),
  private.admin_announcement_hide_reply(uuid, boolean),
  private.admin_announcement_seen_page(uuid, text, jsonb, int),
  private.my_badges(),
  private.can_read_announcement_object(text)
from public, anon;

-- Only what the public wrappers / storage policies call. Internal helpers (targets for another
-- user, audience ids, labels, notify, rate check) stay owner-only.
grant execute on function
  private.announcement_visible(uuid),
  private.announcement_feed_page(uuid, jsonb, int),
  private.announcement_home_card(),
  private.announcement_my_thread_page(uuid, jsonb, int),
  private.announcement_reply(uuid, text),
  private.announcement_mark_seen(uuid[]),
  private.announcement_mark_read(uuid),
  private.admin_announcements_page(uuid, text, jsonb, int),
  private.admin_announcement_stats(uuid),
  private.admin_announcement_save(uuid, text, text, text, boolean, timestamptz, text, text[], text[], boolean),
  private.admin_announcement_set_status(uuid, text),
  private.admin_announcement_threads_page(uuid, text, jsonb, int),
  private.admin_announcement_thread_page(uuid, uuid, jsonb, int),
  private.admin_announcement_mark_read(uuid, uuid),
  private.admin_announcement_reply(uuid, uuid, text),
  private.admin_announcement_hide_reply(uuid, boolean),
  private.admin_announcement_seen_page(uuid, text, jsonb, int),
  private.my_badges(),
  private.can_read_announcement_object(text)
to authenticated;

-- Public wrappers (security invoker; the private functions do the checks) -------------------------

create function public.my_badges()
returns table (approvals int, invites int, unread_messages int, unread_notifications int,
               unread_announcements int)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_badges(); $$;

create function public.announcement_feed_page(p_cursor jsonb default null, p_limit int default 30)
returns table (id uuid, body text, link_url text, image_path text, pinned boolean,
               published_at timestamptz, edited_at timestamptz, expires_at timestamptz,
               seen boolean, unread_replies int, has_thread boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.announcement_feed_page(null, p_cursor, p_limit); $$;

create function public.announcement_get(p_id uuid)
returns table (id uuid, body text, link_url text, image_path text, pinned boolean,
               published_at timestamptz, edited_at timestamptz, expires_at timestamptz,
               seen boolean, unread_replies int, has_thread boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.announcement_feed_page(p_id, null, 1); $$;

create function public.announcement_home_card()
returns table (id uuid, body text, link_url text, image_path text, pinned boolean,
               published_at timestamptz, edited_at timestamptz, expires_at timestamptz,
               seen boolean, unread_replies int, has_thread boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.announcement_home_card(); $$;

create function public.announcement_my_thread_page(
  p_ann uuid, p_cursor jsonb default null, p_limit int default 30
)
returns table (id uuid, body text, from_me boolean, created_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.announcement_my_thread_page(p_ann, p_cursor, p_limit); $$;

create function public.announcement_reply(p_ann uuid, p_body text)
returns table (id uuid, body text, from_me boolean, created_at timestamptz)
language sql volatile security invoker set search_path = ''
as $$ select * from private.announcement_reply(p_ann, p_body); $$;

create function public.announcement_mark_seen(p_ids uuid[])
returns int
language sql volatile security invoker set search_path = ''
as $$ select private.announcement_mark_seen(p_ids); $$;

create function public.announcement_mark_read(p_ann uuid)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.announcement_mark_read(p_ann); $$;

create function public.admin_announcements_page(
  p_status text default 'all', p_cursor jsonb default null, p_limit int default 30
)
returns table (id uuid, body text, link_url text, image_path text, pinned boolean, status text,
               audience text, cities text[], niches text[], expires_at timestamptz,
               published_at timestamptz, edited_at timestamptz, created_at timestamptz,
               sort_at timestamptz, seen_count int, thread_count int, unread_threads int)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_announcements_page(null, p_status, p_cursor, p_limit); $$;

create function public.admin_announcement(p_id uuid)
returns table (id uuid, body text, link_url text, image_path text, pinned boolean, status text,
               audience text, cities text[], niches text[], expires_at timestamptz,
               published_at timestamptz, edited_at timestamptz, created_at timestamptz,
               sort_at timestamptz, seen_count int, thread_count int, unread_threads int)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_announcements_page(p_id, 'all', null, 1); $$;

create function public.admin_announcement_stats(p_ann uuid)
returns table (audience int, seen int, threads int, unread_threads int)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_announcement_stats(p_ann); $$;

create function public.admin_announcement_save(
  p_id uuid,
  p_body text,
  p_link_url text default null,
  p_image_path text default null,
  p_pinned boolean default false,
  p_expires_at timestamptz default null,
  p_audience text default 'everyone',
  p_cities text[] default '{}',
  p_niches text[] default '{}',
  p_notify_again boolean default false
)
returns uuid
language sql volatile security invoker set search_path = ''
as $$
  select private.admin_announcement_save(p_id, p_body, p_link_url, p_image_path, p_pinned,
    p_expires_at, p_audience, p_cities, p_niches, p_notify_again);
$$;

create function public.admin_announcement_set_status(p_ann uuid, p_status text)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.admin_announcement_set_status(p_ann, p_status); $$;

create function public.admin_announcement_threads_page(
  p_ann uuid, p_filter text default 'all', p_cursor jsonb default null, p_limit int default 30
)
returns table (participant_id uuid, label text, role text, last_reply_at timestamptz,
               last_body text, last_from_admin boolean, unread boolean, reply_count int)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_announcement_threads_page(p_ann, p_filter, p_cursor, p_limit); $$;

create function public.admin_announcement_thread_page(
  p_ann uuid, p_participant uuid, p_cursor jsonb default null, p_limit int default 30
)
returns table (id uuid, body text, original_body text, was_masked boolean, from_admin boolean,
               author_label text, hidden boolean, created_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_announcement_thread_page(p_ann, p_participant, p_cursor, p_limit); $$;

create function public.admin_announcement_mark_read(p_ann uuid, p_participant uuid)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.admin_announcement_mark_read(p_ann, p_participant); $$;

create function public.admin_announcement_reply(p_ann uuid, p_participant uuid, p_body text)
returns table (id uuid, created_at timestamptz)
language sql volatile security invoker set search_path = ''
as $$ select * from private.admin_announcement_reply(p_ann, p_participant, p_body); $$;

create function public.admin_announcement_hide_reply(p_reply uuid, p_hidden boolean default true)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.admin_announcement_hide_reply(p_reply, p_hidden); $$;

create function public.admin_announcement_seen_page(
  p_ann uuid, p_filter text default 'seen', p_cursor jsonb default null, p_limit int default 30
)
returns table (user_id uuid, label text, role text, seen_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_announcement_seen_page(p_ann, p_filter, p_cursor, p_limit); $$;

revoke all on function
  public.my_badges(),
  public.announcement_feed_page(jsonb, int),
  public.announcement_get(uuid),
  public.announcement_home_card(),
  public.announcement_my_thread_page(uuid, jsonb, int),
  public.announcement_reply(uuid, text),
  public.announcement_mark_seen(uuid[]),
  public.announcement_mark_read(uuid),
  public.admin_announcements_page(text, jsonb, int),
  public.admin_announcement(uuid),
  public.admin_announcement_stats(uuid),
  public.admin_announcement_save(uuid, text, text, text, boolean, timestamptz, text, text[], text[], boolean),
  public.admin_announcement_set_status(uuid, text),
  public.admin_announcement_threads_page(uuid, text, jsonb, int),
  public.admin_announcement_thread_page(uuid, uuid, jsonb, int),
  public.admin_announcement_mark_read(uuid, uuid),
  public.admin_announcement_reply(uuid, uuid, text),
  public.admin_announcement_hide_reply(uuid, boolean),
  public.admin_announcement_seen_page(uuid, text, jsonb, int)
from public, anon;
grant execute on function
  public.my_badges(),
  public.announcement_feed_page(jsonb, int),
  public.announcement_get(uuid),
  public.announcement_home_card(),
  public.announcement_my_thread_page(uuid, jsonb, int),
  public.announcement_reply(uuid, text),
  public.announcement_mark_seen(uuid[]),
  public.announcement_mark_read(uuid),
  public.admin_announcements_page(text, jsonb, int),
  public.admin_announcement(uuid),
  public.admin_announcement_stats(uuid),
  public.admin_announcement_save(uuid, text, text, text, boolean, timestamptz, text, text[], text[], boolean),
  public.admin_announcement_set_status(uuid, text),
  public.admin_announcement_threads_page(uuid, text, jsonb, int),
  public.admin_announcement_thread_page(uuid, uuid, jsonb, int),
  public.admin_announcement_mark_read(uuid, uuid),
  public.admin_announcement_reply(uuid, uuid, text),
  public.admin_announcement_hide_reply(uuid, boolean),
  public.admin_announcement_seen_page(uuid, text, jsonb, int)
to authenticated;
