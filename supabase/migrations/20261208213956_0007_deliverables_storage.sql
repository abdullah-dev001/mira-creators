-- P06: deliverables, their file versions and the private storage buckets.
-- Tables are admin-only (creators get their own deliverables in 0008). Brands never read the tables:
-- they use brand_deliverables(), which returns only deliverables sent to them and only the
-- preview_watermarked / final files, without internal feedback or creator identity.
-- Videos are never stored here: they are Google Drive links in external_url (D-14).

create table public.deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  campaign_creator_id uuid, -- fk added in 0008
  kind text not null default 'other' check (kind in ('reel', 'story_set', 'post', 'ugc_video',
    'static_design', 'carousel', 'caption', 'page', 'milestone', 'other')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  platform public.platform,
  scheduled_for timestamptz,
  caption text check (char_length(caption) <= 4000),
  due_date date,
  status text not null default 'pending' check (status in ('pending', 'submitted', 'in_review',
    'changes_requested', 'approved_internal', 'sent_to_brand', 'approved_brand', 'published',
    'cancelled')),
  current_version int not null default 0 check (current_version >= 0),
  published_url text check (published_url ~ '^https://' and char_length(published_url) <= 500),
  published_at timestamptz,
  brand_feedback text check (char_length(brand_feedback) <= 2000),
  internal_feedback text check (char_length(internal_feedback) <= 4000),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index deliverables_project_idx on public.deliverables (project_id, status);
create index deliverables_scheduled_idx on public.deliverables (scheduled_for);
create index deliverables_reviewed_by_idx on public.deliverables (reviewed_by);

create trigger set_updated_at before update on public.deliverables
  for each row execute function private.set_updated_at();

create table public.deliverable_files (
  id uuid primary key default gen_random_uuid(),
  deliverable_id uuid not null references public.deliverables (id) on delete cascade,
  version int not null default 1 check (version between 1 and 999),
  storage_path text,
  -- Google Drive / Docs share links only (https). Videos always go here.
  external_url text check (
    external_url ~ '^https://(drive|docs)\.google\.com/[A-Za-z0-9/_?=&.%#-]+$'
    and char_length(external_url) <= 500
  ),
  kind text not null default 'draft'
    check (kind in ('draft', 'final', 'preview_watermarked', 'thumbnail')),
  mime text,
  size_bytes bigint,
  file_name text check (file_name ~ '^[A-Za-z0-9 ._()-]{1,120}$'),
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(storage_path, external_url) = 1),
  check (storage_path is null or (
    storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]{1,3}-[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
    and mime in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
    and size_bytes between 1 and 10485760
  ))
);

create index deliverable_files_deliverable_idx on public.deliverable_files (deliverable_id, version);
create index deliverable_files_uploaded_by_idx on public.deliverable_files (uploaded_by);
create unique index deliverable_files_path_key on public.deliverable_files (storage_path);

-- Storage buckets (private) ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('deliverables', 'deliverables', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('creator-samples', 'creator-samples', false, 10485760,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- File rows: the path must point into this deliverable's folder, the object must already exist,
-- and type + size are taken from the stored object, not from the client. -------------------------

create function private.check_deliverable_file()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project uuid;
  v_meta jsonb;
  v_ext text;
begin
  if new.storage_path is null then
    new.mime := null;
    new.size_bytes := null;
    return new;
  end if;
  select d.project_id into v_project from public.deliverables d where d.id = new.deliverable_id;
  if split_part(new.storage_path, '/', 1) <> v_project::text
     or split_part(new.storage_path, '/', 2) <> new.deliverable_id::text then
    raise exception 'file path does not match the deliverable' using errcode = '22023';
  end if;
  select o.metadata into v_meta from storage.objects o
    where o.bucket_id = 'deliverables' and o.name = new.storage_path;
  if v_meta is null then
    raise exception 'file not uploaded' using errcode = '22023';
  end if;
  new.mime := v_meta ->> 'mimetype';
  new.size_bytes := (v_meta ->> 'size')::bigint;
  v_ext := substring(new.storage_path from '\.([a-z]+)$');
  if (v_ext, new.mime) not in (('jpg', 'image/jpeg'), ('png', 'image/png'), ('webp', 'image/webp'),
                               ('pdf', 'application/pdf')) then
    raise exception 'file type not allowed' using errcode = '22023';
  end if;
  return new;
end;
$$;

create function private.bump_deliverable_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.deliverables set current_version = greatest(current_version, new.version)
    where id = new.deliverable_id;
  return null;
end;
$$;

revoke all on function private.check_deliverable_file(), private.bump_deliverable_version()
  from public;

create trigger check_deliverable_file before insert or update on public.deliverable_files
  for each row execute function private.check_deliverable_file();
create trigger bump_deliverable_version after insert on public.deliverable_files
  for each row execute function private.bump_deliverable_version();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.deliverables enable row level security;
alter table public.deliverable_files enable row level security;

revoke all on table public.deliverables, public.deliverable_files from anon, authenticated;
grant select, insert, update, delete on table public.deliverables, public.deliverable_files
  to authenticated;
grant all on table public.deliverables, public.deliverable_files to service_role;

create policy deliverables_select on public.deliverables for select to authenticated
  using ((select private.is_admin()));
create policy deliverables_insert on public.deliverables for insert to authenticated
  with check ((select private.is_admin()));
create policy deliverables_update on public.deliverables for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy deliverables_delete on public.deliverables for delete to authenticated
  using ((select private.is_admin()));

create policy deliverable_files_select on public.deliverable_files for select to authenticated
  using ((select private.is_admin()));
create policy deliverable_files_insert on public.deliverable_files for insert to authenticated
  with check ((select private.is_admin()));
create policy deliverable_files_update on public.deliverable_files for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy deliverable_files_delete on public.deliverable_files for delete to authenticated
  using ((select private.is_admin()));

-- Storage policies ------------------------------------------------------------------------------------

-- Upload path: {project_id}/{deliverable_id}/{version}-{uuid}.{ext}, deliverable in that project.
create function private.deliverable_path_ok(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]{1,3}-[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
    and exists (
      select 1 from public.deliverables d
      where d.id::text = split_part(p_name, '/', 2)
        and d.project_id::text = split_part(p_name, '/', 1)
    );
$$;

-- Admin reads everything; a brand member reads only preview/final files of deliverables sent to
-- their own brand, on a project visible to the brand.
create function private.can_read_deliverable_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1
    from public.deliverable_files f
    join public.deliverables d on d.id = f.deliverable_id
    join public.projects p on p.id = d.project_id
    where f.storage_path = p_name
      and f.kind in ('preview_watermarked', 'final')
      and d.status in ('sent_to_brand', 'approved_brand', 'published')
      and p.visible_to_brand
      and p.brand_id in (select private.my_brand_ids())
  );
$$;

revoke all on function private.deliverable_path_ok(text), private.can_read_deliverable_object(text)
  from public;
grant execute on function private.deliverable_path_ok(text), private.can_read_deliverable_object(text)
  to authenticated;

create policy deliverables_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'deliverables' and (select private.can_read_deliverable_object(name)));
create policy deliverables_objects_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'deliverables'
    and (select private.is_admin())
    and (select private.deliverable_path_ok(name))
  );
create policy deliverables_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'deliverables' and (select private.is_admin()));

-- creator-samples: admin only for now; brand read on a visible shortlist comes with 0008.
create policy creator_samples_select on storage.objects for select to authenticated
  using (bucket_id = 'creator-samples' and (select private.is_admin()));
create policy creator_samples_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'creator-samples'
    and (select private.is_admin())
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  );
create policy creator_samples_delete on storage.objects for delete to authenticated
  using (bucket_id = 'creator-samples' and (select private.is_admin()));

-- Brand reads -------------------------------------------------------------------------------------

-- Deliverables sent to the caller's brands (one project, or all when p_project is null).
create function private.brand_deliverables(p_project uuid)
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
         d.caption, d.due_date, d.status, d.current_version, d.published_url, d.published_at,
         d.brand_feedback, d.reviewed_at, d.updated_at,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', f.id, 'version', f.version, 'kind', f.kind, 'storage_path', f.storage_path,
             'external_url', f.external_url, 'mime', f.mime, 'file_name', f.file_name,
             'created_at', f.created_at) order by f.version desc, f.created_at desc)
           from public.deliverable_files f
           where f.deliverable_id = d.id and f.kind in ('preview_watermarked', 'final')
         ), '[]'::jsonb)
  from public.deliverables d
  join public.projects p on p.id = d.project_id
  where (p_project is null or d.project_id = p_project)
    and p.visible_to_brand
    and p.brand_id in (select private.my_brand_ids())
    and d.status in ('sent_to_brand', 'approved_brand', 'published')
  order by coalesce(d.scheduled_for, d.updated_at) desc
  limit 500;
$$;

create function private.brand_review_deliverable(p_deliverable uuid, p_decision text, p_feedback text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_feedback text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  if private.my_role() is distinct from 'brand' or not private.is_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_decision not in ('approved_brand', 'changes_requested') then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  if char_length(v_feedback) > 2000 then
    raise exception 'feedback too long' using errcode = '22023';
  end if;
  if p_decision = 'changes_requested' and v_feedback is null then
    raise exception 'feedback required' using errcode = '22023';
  end if;
  update public.deliverables d
    set status = p_decision, brand_feedback = v_feedback, reviewed_at = now(),
        reviewed_by = (select auth.uid())
    from public.projects p
    where d.id = p_deliverable
      and p.id = d.project_id
      and p.visible_to_brand
      and p.brand_id in (select private.my_brand_ids())
      and d.status = 'sent_to_brand';
  if not found then
    raise exception 'not found or not waiting for review' using errcode = '42501';
  end if;
  return p_decision;
end;
$$;

revoke all on function private.brand_deliverables(uuid),
  private.brand_review_deliverable(uuid, text, text) from public;
grant execute on function private.brand_deliverables(uuid),
  private.brand_review_deliverable(uuid, text, text) to authenticated;

create function public.brand_deliverables(p_project uuid default null)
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
security invoker
set search_path = ''
as $$ select * from private.brand_deliverables(p_project); $$;

create function public.brand_review_deliverable(
  p_deliverable uuid,
  p_decision text,
  p_feedback text default null
)
returns text
language sql
volatile
security invoker
set search_path = ''
as $$ select private.brand_review_deliverable(p_deliverable, p_decision, p_feedback); $$;

revoke all on function public.brand_deliverables(uuid),
  public.brand_review_deliverable(uuid, text, text) from public, anon;
grant execute on function public.brand_deliverables(uuid),
  public.brand_review_deliverable(uuid, text, text) to authenticated;
