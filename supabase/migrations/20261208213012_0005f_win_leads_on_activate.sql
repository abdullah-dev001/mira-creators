-- When a brand's service becomes active, its open leads for that service are won.
-- Security invoker on purpose: only an admin can write brand_services or leads (RLS), so nobody
-- else can reach this, and it never touches another brand or service.

create function private.win_open_leads_on_activate()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.leads
  set status = 'won'
  where brand_id = new.brand_id
    and service_key = new.service_key
    and status not in ('won', 'lost');
  return null;
end;
$$;
revoke all on function private.win_open_leads_on_activate() from public;

create trigger win_open_leads_on_insert after insert on public.brand_services
  for each row when (new.status = 'active')
  execute function private.win_open_leads_on_activate();

create trigger win_open_leads_on_update after update of status on public.brand_services
  for each row when (new.status = 'active' and old.status is distinct from new.status)
  execute function private.win_open_leads_on_activate();
