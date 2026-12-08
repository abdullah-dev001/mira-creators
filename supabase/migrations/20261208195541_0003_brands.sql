-- P04: brands and their members.
-- A brand member sees only their own brand (and never notes_internal); only an active admin writes.
-- The view `brand_public` (what creators may see) comes with 0008, when creators are linked to
-- brands through projects: until then nobody but admin and members reads a brand.

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  logo_url text check (char_length(logo_url) <= 2000),
  industry text check (industry in ('lawn', 'pret', 'skincare', 'other')),
  city text check (char_length(city) <= 80),
  website text check (char_length(website) <= 300),
  instagram_url text check (char_length(instagram_url) <= 300),
  status text not null default 'active' check (status in ('lead', 'active', 'paused', 'ended')),
  notes_internal text check (char_length(notes_internal) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index brands_status_name_idx on public.brands (status, name);

create table public.brand_members (
  brand_id uuid not null references public.brands (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (brand_id, user_id)
);

create index brand_members_user_idx on public.brand_members (user_id);

create trigger set_updated_at before update on public.brands
  for each row execute function private.set_updated_at();

-- Helpers -----------------------------------------------------------------------------------------

create function private.my_brand_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select bm.brand_id
  from public.brand_members bm
  join public.profiles p on p.id = bm.user_id
  where bm.user_id = (select auth.uid()) and p.status = 'active';
$$;

create function private.is_brand_member(p_brand uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.my_brand_ids() as b(id) where b.id = p_brand);
$$;

revoke all on function private.my_brand_ids(), private.is_brand_member(uuid) from public;
grant execute on function private.my_brand_ids(), private.is_brand_member(uuid) to authenticated;

-- RLS ---------------------------------------------------------------------------------------------

alter table public.brands enable row level security;
alter table public.brand_members enable row level security;

revoke all on table public.brands, public.brand_members from anon, authenticated;
-- notes_internal is never selectable from the client: admin reads it with admin_brand_notes().
grant select (id, name, slug, logo_url, industry, city, website, instagram_url, status, created_at,
              updated_at)
  on table public.brands to authenticated;
grant insert, update, delete on table public.brands to authenticated;
grant select, insert, update, delete on table public.brand_members to authenticated;
grant all on table public.brands, public.brand_members to service_role;

create policy brands_select on public.brands for select to authenticated
  using ((select private.is_admin()) or id in (select private.my_brand_ids()));
create policy brands_insert on public.brands for insert to authenticated
  with check ((select private.is_admin()));
create policy brands_update on public.brands for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy brands_delete on public.brands for delete to authenticated
  using ((select private.is_admin()));

create policy brand_members_select on public.brand_members for select to authenticated
  using ((select private.is_admin()) or user_id = (select auth.uid()));
create policy brand_members_insert on public.brand_members for insert to authenticated
  with check ((select private.is_admin()));
create policy brand_members_update on public.brand_members for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy brand_members_delete on public.brand_members for delete to authenticated
  using ((select private.is_admin()));

-- Admin reads ---------------------------------------------------------------------------------------
-- Pattern: the security definer body lives in `private` (not exposed); a security invoker wrapper in
-- `public` is the RPC. Every body checks is_admin() itself.

create function private.admin_brand_notes(p_brand uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (select notes_internal from public.brands where id = p_brand);
end;
$$;

-- Members of a brand with their login email (emails live in auth.users).
create function private.admin_brand_members(p_brand uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  status public.account_status,
  member_role text,
  must_change_password boolean,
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
    select bm.user_id, p.full_name, u.email::text, p.status, bm.member_role,
           p.must_change_password, bm.created_at
    from public.brand_members bm
    join public.profiles p on p.id = bm.user_id
    join auth.users u on u.id = bm.user_id
    where bm.brand_id = p_brand
    order by bm.created_at;
end;
$$;

revoke all on function private.admin_brand_notes(uuid), private.admin_brand_members(uuid)
  from public;
grant execute on function private.admin_brand_notes(uuid), private.admin_brand_members(uuid)
  to authenticated;

create function public.admin_brand_notes(p_brand uuid)
returns text
language sql
stable
security invoker
set search_path = ''
as $$ select private.admin_brand_notes(p_brand); $$;

create function public.admin_brand_members(p_brand uuid)
returns table (
  user_id uuid,
  full_name text,
  email text,
  status public.account_status,
  member_role text,
  must_change_password boolean,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.admin_brand_members(p_brand); $$;

revoke all on function public.admin_brand_notes(uuid), public.admin_brand_members(uuid)
  from public, anon;
grant execute on function public.admin_brand_notes(uuid), public.admin_brand_members(uuid)
  to authenticated;

-- Storage: brand logos (public read by URL, admin write) -------------------------------------------
-- No select policy: files are read through their public URL, so nobody can list the bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('brand-logos', 'brand-logos', true, 2097152,
        array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy brand_logos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'brand-logos' and (select private.is_admin()));
create policy brand_logos_update on storage.objects for update to authenticated
  using (bucket_id = 'brand-logos' and (select private.is_admin()))
  with check (bucket_id = 'brand-logos' and (select private.is_admin()));
create policy brand_logos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'brand-logos' and (select private.is_admin()));
