-- Which services the caller's own brand already has an open lead for (not won/lost), so the locked
-- card can show "Requested". Returns service keys only: brands never read lead rows.
-- Definer body in `private`, invoker wrapper in `public` (pattern from 0003).

create function private.my_requested_services()
returns setof public.service_key
language sql
stable
security definer
set search_path = ''
as $$
  select distinct l.service_key
  from public.leads l
  where l.brand_id in (select private.my_brand_ids())
    and l.service_key is not null
    and l.status not in ('won', 'lost');
$$;
revoke all on function private.my_requested_services() from public;
grant execute on function private.my_requested_services() to authenticated;

create function public.my_requested_services()
returns setof public.service_key
language sql
stable
security invoker
set search_path = ''
as $$ select private.my_requested_services(); $$;
revoke all on function public.my_requested_services() from public, anon;
grant execute on function public.my_requested_services() to authenticated;
