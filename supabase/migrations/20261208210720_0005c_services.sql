-- P05 (rest) + items moved from Step 5: services catalog, brand_services, service_teasers,
-- request_service_demo (brand → lead), and admin conversions (lead → brand, application → creator).
-- leads already exists (0005_website_leads); brands never touch it directly, only via the RPC.

create table public.services (
  key public.service_key primary key,
  name text not null,
  tagline text,
  is_core boolean not null default false,
  sort int not null
);

insert into public.services (key, name, tagline, is_core, sort) values
  ('influencer', 'Influencer Marketing', 'Vetted creators, managed end to end.', true, 1),
  ('smm', 'Social Media Management', 'Your pages planned, posted and answered.', true, 2),
  ('ugc', 'UGC Videos', 'Creator-made videos for ads and product pages.', true, 3),
  ('ai_automation', 'AI Automation', 'Replies and follow-ups that run on their own.', false, 4),
  ('shopify', 'Shopify Store Setup', 'A store that loads fast and checks out easily.', false, 5),
  ('web_dev', 'Web Development', 'Fast, simple websites for your brand.', false, 6),
  ('app_dev', 'App Development', 'Apps for loyalty, orders and bookings.', false, 7)
on conflict (key) do nothing;

create table public.brand_services (
  brand_id uuid not null references public.brands (id) on delete cascade,
  service_key public.service_key not null references public.services (key),
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  started_at date,
  ended_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (brand_id, service_key)
);

create index brand_services_service_idx on public.brand_services (service_key);

create table public.service_teasers (
  brand_id uuid not null references public.brands (id) on delete cascade,
  service_key public.service_key not null references public.services (key),
  headline text check (char_length(headline) <= 80),
  body text check (char_length(body) <= 240),
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (brand_id, service_key)
);

create index service_teasers_service_idx on public.service_teasers (service_key);

create trigger set_updated_at before update on public.brand_services
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.service_teasers
  for each row execute function private.set_updated_at();

-- One open locked-service lead per brand + service; also speeds up the duplicate check.
create index leads_brand_service_idx on public.leads (brand_id, service_key, status);

-- RLS ---------------------------------------------------------------------------------------------

alter table public.services enable row level security;
alter table public.brand_services enable row level security;
alter table public.service_teasers enable row level security;

revoke all on table public.services, public.brand_services, public.service_teasers
  from anon, authenticated;
grant select on table public.services to anon, authenticated;
grant update (name, tagline, is_core, sort) on table public.services to authenticated;
grant select, insert, update, delete on table public.brand_services, public.service_teasers
  to authenticated;
grant all on table public.services, public.brand_services, public.service_teasers to service_role;

create policy services_select on public.services for select to anon, authenticated
  using (true);
create policy services_update on public.services for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy brand_services_select on public.brand_services for select to authenticated
  using ((select private.is_admin()) or brand_id in (select private.my_brand_ids()));
create policy brand_services_insert on public.brand_services for insert to authenticated
  with check ((select private.is_admin()));
create policy brand_services_update on public.brand_services for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy brand_services_delete on public.brand_services for delete to authenticated
  using ((select private.is_admin()));

create policy service_teasers_select on public.service_teasers for select to authenticated
  using ((select private.is_admin())
         or (is_visible and brand_id in (select private.my_brand_ids())));
create policy service_teasers_insert on public.service_teasers for insert to authenticated
  with check ((select private.is_admin()));
create policy service_teasers_update on public.service_teasers for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy service_teasers_delete on public.service_teasers for delete to authenticated
  using ((select private.is_admin()));

-- Brand: request a demo / quote for a locked service ------------------------------------------------
-- Definer body in `private`, invoker wrapper in `public` (pattern from 0003).
-- Errors: 42501 not allowed · 22023 bad input · 23505 'already_requested'.

create function private.request_service_demo(p_service public.service_key, p_message text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_brand uuid;
  v_brand_count int;
  v_message text := nullif(btrim(p_message), '');
  v_lead uuid;
begin
  if v_uid is null or not exists (
    select 1 from public.profiles where id = v_uid and role = 'brand' and status = 'active'
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select count(*), min(b.id::text)::uuid into v_brand_count, v_brand
  from private.my_brand_ids() as b(id);
  if v_brand_count <> 1 then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_service is null or char_length(v_message) > 1000 then
    raise exception 'invalid input' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.brand_services
    where brand_id = v_brand and service_key = p_service and status = 'active'
  ) then
    raise exception 'service already active' using errcode = '22023';
  end if;

  -- Serialise requests for this brand + service so a double click cannot make two leads.
  perform pg_advisory_xact_lock(hashtext('demo:' || v_brand::text || ':' || p_service::text));
  if exists (
    select 1 from public.leads
    where brand_id = v_brand and service_key = p_service and source = 'locked_service'
      and status not in ('won', 'lost')
  ) then
    raise exception 'already_requested' using errcode = '23505';
  end if;

  insert into public.leads (brand_id, source, service_key, name, company, email, phone, city, message)
  select v_brand, 'locked_service', p_service,
         coalesce(nullif(p.full_name, ''), b.name), b.name, u.email, p.phone, b.city, v_message
  from public.profiles p
  join auth.users u on u.id = p.id
  cross join public.brands b
  where p.id = v_uid and b.id = v_brand
  returning id into v_lead;

  return v_lead;
end;
$$;
revoke all on function private.request_service_demo(public.service_key, text) from public;
grant execute on function private.request_service_demo(public.service_key, text) to authenticated;

create function public.request_service_demo(p_service public.service_key, p_message text default null)
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $$ select private.request_service_demo(p_service, p_message); $$;
revoke all on function public.request_service_demo(public.service_key, text) from public, anon;
grant execute on function public.request_service_demo(public.service_key, text) to authenticated;

-- Admin: lead → brand -----------------------------------------------------------------------------

create function private.admin_convert_lead_to_brand(p_lead uuid)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_lead public.leads;
  v_brand uuid;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_lead from public.leads where id = p_lead for update;
  if not found then
    raise exception 'lead not found' using errcode = 'P0002';
  end if;
  if v_lead.brand_id is not null then
    raise exception 'already linked to a brand' using errcode = '23505';
  end if;

  insert into public.brands (name, city, status)
  values (left(coalesce(nullif(btrim(v_lead.company), ''), v_lead.name), 120),
          v_lead.city, 'lead')
  returning id into v_brand;

  update public.leads set brand_id = v_brand where id = p_lead;
  return v_brand;
end;
$$;

-- Admin: creator application → creator + creator_private (no login) ---------------------------------

create function private.admin_accept_application(p_application uuid, p_city text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_app public.creator_applications;
  v_creator uuid;
  v_platforms public.platform[] := '{}';
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_app from public.creator_applications where id = p_application for update;
  if not found then
    raise exception 'application not found' using errcode = 'P0002';
  end if;
  if v_app.creator_id is not null then
    raise exception 'already accepted' using errcode = '23505';
  end if;

  if nullif(btrim(v_app.instagram_handle), '') is not null then
    v_platforms := v_platforms || 'instagram'::public.platform;
  end if;
  if nullif(btrim(v_app.tiktok_handle), '') is not null then
    v_platforms := v_platforms || 'tiktok'::public.platform;
  end if;

  insert into public.creators (code, city, niches, platforms, follower_range, status)
  values ('XX-00', -- replaced by the set_creator_code trigger
          coalesce(nullif(btrim(p_city), ''), v_app.city),
          v_app.niches, v_platforms, left(v_app.followers, 40), 'active')
  returning id into v_creator;

  insert into public.creator_private (creator_id, legal_name, instagram_handle, tiktok_handle, phone, email)
  values (v_creator, v_app.full_name, v_app.instagram_handle, v_app.tiktok_handle, v_app.phone,
          v_app.email);

  update public.creator_applications
  set creator_id = v_creator, status = 'accepted'
  where id = p_application;
  return v_creator;
end;
$$;

revoke all on function private.admin_convert_lead_to_brand(uuid),
  private.admin_accept_application(uuid, text) from public;
grant execute on function private.admin_convert_lead_to_brand(uuid),
  private.admin_accept_application(uuid, text) to authenticated;

create function public.admin_convert_lead_to_brand(p_lead uuid)
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $$ select private.admin_convert_lead_to_brand(p_lead); $$;

create function public.admin_accept_application(p_application uuid, p_city text default null)
returns uuid
language sql
volatile
security invoker
set search_path = ''
as $$ select private.admin_accept_application(p_application, p_city); $$;

revoke all on function public.admin_convert_lead_to_brand(uuid),
  public.admin_accept_application(uuid, text) from public, anon;
grant execute on function public.admin_convert_lead_to_brand(uuid),
  public.admin_accept_application(uuid, text) to authenticated;
