-- Helpers and trigger functions live in `private`, which is NOT exposed by the Data API.
create schema if not exists private;
revoke all on schema private from public;
-- RLS policies run as the caller, so `authenticated` needs usage here (and execute on the helpers).
grant usage on schema private to authenticated;

create type public.app_role as enum ('admin', 'brand', 'creator');
create type public.account_status as enum ('pending', 'active', 'suspended');
create type public.service_key as enum ('influencer', 'smm', 'ugc', 'ai_automation', 'shopify', 'web_dev', 'app_dev');
create type public.project_status as enum ('draft', 'active', 'on_hold', 'completed', 'cancelled');
create type public.platform as enum ('instagram', 'tiktok', 'youtube', 'facebook', 'other');
create type public.lead_status as enum ('new', 'contacted', 'demo_booked', 'proposal_sent', 'won', 'lost');

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public;

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Policies need private.is_admin(), so they are added in 0002. Until then RLS denies everything.
alter table public.app_settings enable row level security;
revoke all on table public.app_settings from anon, authenticated;
grant select, update on table public.app_settings to authenticated;
grant all on table public.app_settings to service_role;

create trigger set_updated_at before update on public.app_settings
  for each row execute function private.set_updated_at();
