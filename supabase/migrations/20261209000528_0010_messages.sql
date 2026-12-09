-- P10: messages (no realtime).
-- * Two thread kinds only: brand_admin and creator_admin. A check constraint makes a
--   brand↔creator thread impossible, and only brand-role users can act in brand threads, only the
--   thread's creator in creator threads, so no thread ever holds both a brand member and a creator.
-- * Project threads: the project must belong to the thread's brand, or the thread's creator must be
--   on that project (invited onward) in campaign_creators.
-- * Messages from brands and creators are masked before they are stored (phones incl. 03xx / +92 /
--   spaced digits, emails, @handles, links). The original goes to message_originals (admin only).
-- * Length cap (4000) and rate limit (20 messages / minute / user) are checked in the database.
-- * Attachments: images/PDF ≤ 10 MB in the private bucket message-files, path
--   {thread_id}/{uuid}.{ext}, readable by the thread's parties only (signed URLs in the client).

-- Tables ------------------------------------------------------------------------------------------

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('brand_admin', 'creator_admin')),
  brand_id uuid references public.brands (id) on delete cascade,
  creator_id uuid references public.creators (id) on delete cascade,
  project_id uuid references public.projects (id) on delete restrict,
  subject text check (char_length(subject) between 1 and 120),
  last_message_at timestamptz,
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint threads_one_side check (
    (kind = 'brand_admin' and brand_id is not null and creator_id is null)
    or (kind = 'creator_admin' and creator_id is not null and brand_id is null)
  )
);

-- One general thread per brand / creator, one thread per project and side.
create unique index threads_brand_general_idx on public.threads (brand_id)
  where kind = 'brand_admin' and project_id is null;
create unique index threads_creator_general_idx on public.threads (creator_id)
  where kind = 'creator_admin' and project_id is null;
create unique index threads_brand_project_idx on public.threads (brand_id, project_id)
  where kind = 'brand_admin' and project_id is not null;
create unique index threads_creator_project_idx on public.threads (creator_id, project_id)
  where kind = 'creator_admin' and project_id is not null;
create index threads_project_idx on public.threads (project_id);
create index threads_created_by_idx on public.threads (created_by);
create index threads_last_message_idx on public.threads (last_message_at desc nulls last);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  -- 4000 is checked in the trigger before masking; masking may lengthen the text a little.
  body text not null default '' check (char_length(body) <= 6000),
  attachments jsonb not null default '[]'::jsonb
    check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 5),
  was_masked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_not_empty check (btrim(body) <> '' or jsonb_array_length(attachments) > 0)
);

create index messages_thread_idx on public.messages (thread_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, created_at desc);

-- Deferred: the masking trigger writes the original before the message row exists.
create table public.message_originals (
  message_id uuid primary key
    references public.messages (id) on delete cascade deferrable initially deferred,
  original_body text not null
);

create table public.thread_reads (
  thread_id uuid not null references public.threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

create index thread_reads_user_idx on public.thread_reads (user_id);

-- Helpers -----------------------------------------------------------------------------------------

-- Is the caller a party of a thread with these sides? Admin: all. Brand-role users: their own
-- brand's brand_admin threads. Creator-role users: their own creator_admin threads.
create function private.is_thread_party(p_kind text, p_brand uuid, p_creator uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_active() and (
    private.is_admin()
    or (p_kind = 'brand_admin' and private.my_role() = 'brand'
        and private.is_brand_member(p_brand))
    or (p_kind = 'creator_admin' and private.my_role() = 'creator'
        and p_creator = private.my_creator_id())
  );
$$;

create function private.can_access_thread(p_thread uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.threads t
    where t.id = p_thread and private.is_thread_party(t.kind, t.brand_id, t.creator_id)
  );
$$;

-- Masks contact details: emails, links (with or without http, social/WhatsApp domains),
-- @handles, phone numbers (03xx…, +92…, 92…, 3xx xxxxxxx, any run of 11+ digits with spaces,
-- dots, dashes or brackets between them). Prices like "PKR 18,000" or "18000-25000" stay.
create function private.mask_contact_text(p_body text)
returns text
language sql
immutable
security definer
set search_path = ''
as $$
  select
    -- phones: Pakistani mobiles, then long digit runs (spaced digits too)
    regexp_replace(
    regexp_replace(
    regexp_replace(
    -- @handles (not part of a word, so emails are already gone)
    regexp_replace(
    -- bare domains: instagram.com/x, wa.me/92…, linktr.ee/x, shop.pk
    regexp_replace(
    -- links with a scheme or www
    regexp_replace(
    -- emails
    regexp_replace(p_body,
      '[A-Za-z0-9._%+-]+(@|\s*(\(at\)|\[at\])\s*)[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}',
      '[hidden by Mira]', 'gi'),
      '(https?://|www\.)\S+', '[hidden by Mira]', 'gi'),
      '\m[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|net|org|pk|me|io|co|ly|ee|be|am|gg|app|link|site|online|store|shop|info|biz|tv|in)\M(/\S*)?',
      '[hidden by Mira]', 'gi'),
      '(^|[^A-Za-z0-9_])@[A-Za-z0-9._]{2,30}', '\1[hidden by Mira]', 'g'),
      '(\+|00)?\s*92[\s.()-]*3\d{2}[\s.-]*\d{3}[\s.-]*\d{4}', '[hidden by Mira]', 'g'),
      '\m0?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\M', '[hidden by Mira]', 'g'),
      '\+?\d([\s().-]?\d){10,}', '[hidden by Mira]', 'g');
$$;

revoke all on function private.is_thread_party(text, uuid, uuid),
  private.can_access_thread(uuid), private.mask_contact_text(text) from public;
grant execute on function private.is_thread_party(text, uuid, uuid),
  private.can_access_thread(uuid) to authenticated;

-- Thread rules: sides never change; a project thread's project must be the brand's own, or the
-- creator must be on it (invited onward: before that the creator has not been told about it).
create function private.check_thread()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.kind, new.brand_id, new.creator_id, new.project_id)
       is distinct from (old.kind, old.brand_id, old.creator_id, old.project_id) then
    raise exception 'thread sides cannot change' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.last_message_at := null;
  end if;
  if new.project_id is not null then
    if new.kind = 'brand_admin' and not exists (
      select 1 from public.projects p where p.id = new.project_id and p.brand_id = new.brand_id
    ) then
      raise exception 'project does not belong to this brand' using errcode = '23514';
    end if;
    if new.kind = 'creator_admin' and not exists (
      select 1 from public.campaign_creators cc
      where cc.project_id = new.project_id and cc.creator_id = new.creator_id
        and cc.status not in ('suggested', 'shortlisted', 'brand_approved', 'brand_passed')
    ) then
      raise exception 'creator is not on this project' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- Before a message is stored: server-set sender + time, party check, length, rate limit,
-- attachments from the stored objects, masking for brand/creator senders.
create function private.prepare_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_admin boolean := private.is_admin();
  v_masked text;
  v_item jsonb;
  v_meta jsonb;
  v_path text;
  v_ext text;
  v_mime text;
  v_out jsonb := '[]'::jsonb;
  v_n int := 0;
begin
  if v_uid is null or not private.can_access_thread(new.thread_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  new.sender_id := v_uid;
  new.created_at := now();
  new.was_masked := false;
  new.body := coalesce(new.body, '');

  if char_length(new.body) > 4000 then
    raise exception 'MESSAGE_TOO_LONG' using errcode = 'P0001',
      hint = 'Messages can be up to 4000 characters.';
  end if;

  -- One sender at a time, so parallel requests cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended('message-rate:' || v_uid::text, 0));
  if (select count(*) from public.messages m
      where m.sender_id = v_uid and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'MESSAGE_RATE_LIMIT' using errcode = 'P0001',
      hint = 'At most 20 messages a minute.';
  end if;

  if jsonb_typeof(coalesce(new.attachments, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(new.attachments, '[]'::jsonb)) > 5 then
    raise exception 'too many attachments' using errcode = '22023';
  end if;
  for v_item in select value from jsonb_array_elements(coalesce(new.attachments, '[]'::jsonb)) loop
    v_n := v_n + 1;
    v_path := v_item ->> 'path';
    if v_path is null or v_path !~ ('^' || new.thread_id::text
         || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$') then
      raise exception 'attachment path does not match the thread' using errcode = '22023';
    end if;
    select o.metadata into v_meta from storage.objects o
      where o.bucket_id = 'message-files' and o.name = v_path and o.owner_id = v_uid::text;
    if v_meta is null then
      raise exception 'attachment not uploaded' using errcode = '22023';
    end if;
    v_mime := v_meta ->> 'mimetype';
    v_ext := substring(v_path from '\.([a-z]+)$');
    if (v_ext, v_mime) not in (('jpg', 'image/jpeg'), ('png', 'image/png'),
                               ('webp', 'image/webp'), ('pdf', 'application/pdf'))
       or (v_meta ->> 'size')::bigint > 10485760 then
      raise exception 'file type not allowed' using errcode = '22023';
    end if;
    v_out := v_out || jsonb_build_object(
      'path', v_path,
      'mime', v_mime,
      'size', (v_meta ->> 'size')::bigint,
      -- File names can carry contact details: brands and creators get plain names.
      'name', case when v_admin
                then left(regexp_replace(coalesce(v_item ->> 'name', ''), '[^A-Za-z0-9 ._()-]', '',
                                         'g'), 120)
                when v_mime = 'application/pdf' then 'Document ' || v_n
                else 'Image ' || v_n end);
  end loop;
  new.attachments := v_out;

  if btrim(new.body) = '' and v_n = 0 then
    raise exception 'empty message' using errcode = '23514';
  end if;

  if not v_admin then
    v_masked := private.mask_contact_text(new.body);
    if v_masked is distinct from new.body then
      insert into public.message_originals (message_id, original_body) values (new.id, new.body);
      new.body := v_masked;
      new.was_masked := true;
    end if;
  end if;
  return new;
end;
$$;

create function private.touch_thread()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.threads set last_message_at = new.created_at where id = new.thread_id;
  insert into public.thread_reads (thread_id, user_id, last_read_at)
    values (new.thread_id, new.sender_id, new.created_at)
    on conflict (thread_id, user_id) do update set last_read_at = excluded.last_read_at;
  return null;
end;
$$;

revoke all on function private.check_thread(), private.prepare_message(), private.touch_thread()
  from public;

create trigger check_thread before insert or update on public.threads
  for each row execute function private.check_thread();
create trigger prepare_message before insert on public.messages
  for each row execute function private.prepare_message();
create trigger touch_thread after insert on public.messages
  for each row execute function private.touch_thread();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.threads enable row level security;
alter table public.messages enable row level security;
alter table public.message_originals enable row level security;
alter table public.thread_reads enable row level security;

revoke all on table public.threads, public.messages, public.message_originals, public.thread_reads
  from anon, authenticated;
grant select on table public.threads, public.messages, public.thread_reads to authenticated;
grant insert (kind, brand_id, creator_id, project_id, subject) on table public.threads
  to authenticated;
grant update (subject, archived) on table public.threads to authenticated;
grant insert (id, thread_id, body, attachments) on table public.messages to authenticated;
grant select on table public.message_originals to authenticated;
grant all on table public.threads, public.messages, public.message_originals, public.thread_reads
  to service_role;

create policy threads_select on public.threads for select to authenticated
  using ((select private.is_thread_party(kind, brand_id, creator_id)));
create policy threads_insert on public.threads for insert to authenticated
  with check ((select private.is_admin()));
create policy threads_update on public.threads for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy messages_select on public.messages for select to authenticated
  using ((select private.can_access_thread(thread_id)));
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and (select private.can_access_thread(thread_id)));

create policy message_originals_select on public.message_originals for select to authenticated
  using ((select private.is_admin()));

create policy thread_reads_select on public.thread_reads for select to authenticated
  using (user_id = (select auth.uid()));

-- Storage -----------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('message-files', 'message-files', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- {thread_id}/{uuid}.{ext} inside a thread the caller is a party of.
create function private.can_use_message_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                   || '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$')
      then private.can_access_thread(split_part(p_name, '/', 1)::uuid)
    else false
  end;
$$;

revoke all on function private.can_use_message_object(text) from public;
grant execute on function private.can_use_message_object(text) to authenticated;

create policy message_files_select on storage.objects for select to authenticated
  using (bucket_id = 'message-files' and (select private.can_use_message_object(name)));
create policy message_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'message-files' and (select private.can_use_message_object(name)));

-- RPCs --------------------------------------------------------------------------------------------

-- The caller's threads with a display title, last message preview and unread count.
-- Brands and creators see "Mira team"; admin sees the brand name / creator code + name.
create function private.list_threads()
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
  unread int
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
         (select count(*)::int from public.messages m
          where m.thread_id = t.id
            and m.sender_id is distinct from (select auth.uid())
            and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz))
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
  where private.is_thread_party(t.kind, t.brand_id, t.creator_id)
  order by t.last_message_at desc nulls last, t.created_at desc;
$$;

-- Messages of one thread (latest p_limit, oldest first). Admin also gets the original text of
-- masked messages; brands and creators only see "Mira team" for admins and never their ids.
create function private.thread_messages(p_thread uuid, p_limit int)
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
  select * from (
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
    from public.messages m
    left join public.profiles sp on sp.id = m.sender_id
    left join public.message_originals o on o.message_id = m.id
    where m.thread_id = p_thread and private.can_access_thread(p_thread)
    order by m.created_at desc, m.id desc
    limit least(greatest(coalesce(p_limit, 200), 1), 500)
  ) x
  order by x.created_at, x.id;
$$;

create function private.mark_thread_read(p_thread uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.can_access_thread(p_thread) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.thread_reads (thread_id, user_id, last_read_at)
    values (p_thread, (select auth.uid()), now())
    on conflict (thread_id, user_id) do update set last_read_at = excluded.last_read_at;
end;
$$;

create function private.my_unread_counts()
returns table (unread_messages int, unread_threads int)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(l.unread), 0)::int, count(*) filter (where l.unread > 0)::int
  from private.list_threads() l
  where not l.archived;
$$;

-- The brand's / creator's general "Mira team" thread, created on first use.
create function private.my_default_thread()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := private.my_role();
  v_brand uuid;
  v_creator uuid;
  v_id uuid;
begin
  if not private.is_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_role = 'brand' then
    if (select count(*) from private.my_brand_ids()) <> 1 then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    v_brand := (select b from private.my_brand_ids() as b limit 1);
    select t.id into v_id from public.threads t
      where t.kind = 'brand_admin' and t.brand_id = v_brand and t.project_id is null;
    if v_id is null then
      insert into public.threads (kind, brand_id) values ('brand_admin', v_brand)
        on conflict (brand_id) where kind = 'brand_admin' and project_id is null do nothing
        returning threads.id into v_id;
      if v_id is null then
        select t.id into v_id from public.threads t
          where t.kind = 'brand_admin' and t.brand_id = v_brand and t.project_id is null;
      end if;
    end if;
  elsif v_role = 'creator' then
    v_creator := private.my_creator_id();
    if v_creator is null then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    select t.id into v_id from public.threads t
      where t.kind = 'creator_admin' and t.creator_id = v_creator and t.project_id is null;
    if v_id is null then
      insert into public.threads (kind, creator_id) values ('creator_admin', v_creator)
        on conflict (creator_id) where kind = 'creator_admin' and project_id is null do nothing
        returning threads.id into v_id;
      if v_id is null then
        select t.id into v_id from public.threads t
          where t.kind = 'creator_admin' and t.creator_id = v_creator and t.project_id is null;
      end if;
    end if;
  else
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

-- Admin: find or create the thread with a brand or a creator (exactly one), optionally per project.
create function private.admin_open_thread(p_brand uuid, p_creator uuid, p_project uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (p_brand is null) = (p_creator is null) then
    raise exception 'give a brand or a creator' using errcode = '22023';
  end if;
  select t.id into v_id from public.threads t
    where t.brand_id is not distinct from p_brand
      and t.creator_id is not distinct from p_creator
      and t.project_id is not distinct from p_project;
  if v_id is null then
    insert into public.threads (kind, brand_id, creator_id, project_id)
      values (case when p_brand is not null then 'brand_admin' else 'creator_admin' end,
              p_brand, p_creator, p_project)
      returning threads.id into v_id;
  end if;
  return v_id;
end;
$$;

revoke all on function private.list_threads(), private.thread_messages(uuid, int),
  private.mark_thread_read(uuid), private.my_unread_counts(), private.my_default_thread(),
  private.admin_open_thread(uuid, uuid, uuid) from public;
grant execute on function private.list_threads(), private.thread_messages(uuid, int),
  private.mark_thread_read(uuid), private.my_unread_counts(), private.my_default_thread(),
  private.admin_open_thread(uuid, uuid, uuid) to authenticated;

-- Public wrappers (security invoker) ------------------------------------------------------------

create function public.list_threads()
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
  unread int
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.list_threads(); $$;

create function public.thread_messages(p_thread uuid, p_limit int default 200)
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
security invoker
set search_path = ''
as $$ select * from private.thread_messages(p_thread, p_limit); $$;

create function public.mark_thread_read(p_thread uuid)
returns void
language sql
volatile
security invoker
set search_path = ''
as $$ select private.mark_thread_read(p_thread); $$;

create function public.my_unread_counts()
returns table (unread_messages int, unread_threads int)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_unread_counts(); $$;

create function public.my_default_thread()
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $$ select private.my_default_thread(); $$;

create function public.admin_open_thread(
  p_brand uuid default null,
  p_creator uuid default null,
  p_project uuid default null
)
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $$ select private.admin_open_thread(p_brand, p_creator, p_project); $$;

revoke all on function public.list_threads(), public.thread_messages(uuid, int),
  public.mark_thread_read(uuid), public.my_unread_counts(), public.my_default_thread(),
  public.admin_open_thread(uuid, uuid, uuid) from public, anon;
grant execute on function public.list_threads(), public.thread_messages(uuid, int),
  public.mark_thread_read(uuid), public.my_unread_counts(), public.my_default_thread(),
  public.admin_open_thread(uuid, uuid, uuid) to authenticated;
