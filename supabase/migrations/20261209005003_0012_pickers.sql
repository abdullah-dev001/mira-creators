-- 0012_pickers — searchable async pickers (works with 1000+ creators/brands).
--   * admin_creator_picker: admin-only keyset search over creators by code, city, legal name or
--     handle (names/handles live in creator_private, which only admins and the creator can read).
--   * trigram indexes for those searches and for the creators list search (code/city).
--   Brand pickers use PostgREST on brands (RLS untouched; brands_name_trgm_idx exists from 0011).
-- Additive only.

create index creators_code_trgm_idx on public.creators using gin (code extensions.gin_trgm_ops);
create index creators_city_trgm_idx on public.creators using gin (city extensions.gin_trgm_ops);
create index creator_private_legal_name_trgm_idx
  on public.creator_private using gin (legal_name extensions.gin_trgm_ops);
create index creator_private_instagram_trgm_idx
  on public.creator_private using gin (instagram_handle extensions.gin_trgm_ops);
create index creator_private_tiktok_trgm_idx
  on public.creator_private using gin (tiktok_handle extensions.gin_trgm_ops);

create function private.admin_creator_picker(
  p_search text,
  p_status text,
  p_unlinked boolean,
  p_cursor jsonb,
  p_limit int
)
returns table (
  id uuid,
  code text,
  city text,
  status text,
  legal_name text,
  instagram_handle text,
  has_login boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_term text := nullif(btrim(coalesce(p_search, '')), '');
  v_like text;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_term is not null then
    v_like := '%' || replace(replace(replace(left(v_term, 80), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;
  return query
    select c.id, c.code, c.city, c.status, cp.legal_name, cp.instagram_handle, c.user_id is not null
    from public.creators c
    left join public.creator_private cp on cp.creator_id = c.id
    where (p_status is null or c.status = p_status)
      and (not coalesce(p_unlinked, false) or c.user_id is null)
      and (v_like is null
           or c.code ilike v_like
           or c.city ilike v_like
           or cp.legal_name ilike v_like
           or cp.instagram_handle ilike v_like
           or cp.tiktok_handle ilike v_like)
      and (p_cursor is null
           or (c.code, c.id) > ((p_cursor->>'code')::text, (p_cursor->>'id')::uuid))
    order by c.code, c.id
    limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$$;

revoke all on function private.admin_creator_picker(text, text, boolean, jsonb, int) from public;
grant execute on function private.admin_creator_picker(text, text, boolean, jsonb, int)
  to authenticated;

create function public.admin_creator_picker(
  p_search text default null,
  p_status text default null,
  p_unlinked boolean default false,
  p_cursor jsonb default null,
  p_limit int default 20
)
returns table (
  id uuid, code text, city text, status text, legal_name text, instagram_handle text,
  has_login boolean
)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_creator_picker(p_search, p_status, p_unlinked, p_cursor, p_limit); $$;

revoke all on function public.admin_creator_picker(text, text, boolean, jsonb, int) from public, anon;
grant execute on function public.admin_creator_picker(text, text, boolean, jsonb, int)
  to authenticated;
