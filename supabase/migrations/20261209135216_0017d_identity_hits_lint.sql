-- Lint fix for 0017: typed empty array in admin_identity_hits (no behaviour change).
create or replace function private.admin_identity_hits(p_project uuid, p_texts text[])
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_text text := lower(array_to_string(coalesce(p_texts, '{}'), ' '));
  v_hits text[];
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_project is null or btrim(v_text) = '' then
    return '{}'::text[];
  end if;
  with terms as (
    select lower(btrim(t)) as term
    from public.campaign_creators cc
    join public.creator_private cp on cp.creator_id = cc.creator_id,
    lateral unnest(
      array[cp.legal_name, ltrim(cp.instagram_handle, '@'), ltrim(cp.tiktok_handle, '@')]
      || regexp_split_to_array(coalesce(cp.legal_name, ''), '\s+')
    ) as t
    where cc.project_id = p_project and t is not null and char_length(btrim(t)) >= 3
  )
  select coalesce(array_agg(distinct term order by term), '{}') into v_hits
  from terms
  where v_text ~ ('(^|[^[:alnum:]_])'
                  || regexp_replace(term, '([.*+?^${}()|\[\]\\])', '\\\1', 'g')
                  || '($|[^[:alnum:]_])');
  return v_hits;
end;
$$;
