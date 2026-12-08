-- Website lead capture (Step 5): `leads` (from 0005_services_leads) and `creator_applications`
-- (from 0013_website). services, brand_services, service_teasers and request_service_demo come in
-- Step 6. brands/creators/profiles links are plain uuids for now; their foreign keys are added once
-- those tables exist (P04).
--
-- Only an active admin reads or updates these tables. Nobody inserts from the client: the public
-- forms go through the edge functions submit-lead / submit-creator-application (secret key).

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid, -- FK to brands added in P04
  source text not null default 'website_brief'
    check (source in ('website_brief', 'locked_service', 'creator_referral', 'whatsapp', 'manual')),
  service_key public.service_key,
  name text not null check (char_length(name) between 1 and 120),
  company text check (char_length(company) <= 120),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  city text check (char_length(city) <= 80),
  budget_range text check (char_length(budget_range) <= 60),
  launch_date text check (char_length(launch_date) <= 60),
  message text check (char_length(message) <= 2000),
  status public.lead_status not null default 'new',
  utm jsonb check (utm is null or pg_column_size(utm) <= 2048),
  page text check (char_length(page) <= 300),
  assigned_to uuid, -- FK to profiles added with brands (P04)
  next_follow_up date,
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index leads_status_created_idx on public.leads (status, created_at desc);
create index leads_email_created_idx on public.leads (lower(email), created_at desc);
create index leads_phone_created_idx on public.leads (phone, created_at desc);

create table public.creator_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  city text check (char_length(city) <= 80),
  instagram_handle text check (char_length(instagram_handle) <= 60),
  tiktok_handle text check (char_length(tiktok_handle) <= 60),
  followers text check (char_length(followers) <= 60),
  niches text[] not null default '{}' check (cardinality(niches) <= 12),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 254),
  message text check (char_length(message) <= 2000),
  status text not null default 'new' check (status in ('new', 'reviewing', 'accepted', 'rejected')),
  creator_id uuid, -- FK to creators added in P04
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index creator_applications_status_created_idx
  on public.creator_applications (status, created_at desc);
create index creator_applications_email_created_idx
  on public.creator_applications (lower(email), created_at desc);
create index creator_applications_phone_created_idx
  on public.creator_applications (phone, created_at desc);

create trigger set_updated_at before update on public.leads
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.creator_applications
  for each row execute function private.set_updated_at();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.leads enable row level security;
alter table public.creator_applications enable row level security;

revoke all on table public.leads, public.creator_applications from anon, authenticated;
-- Admin edits only the pipeline columns; submitted text stays as sent.
grant select on table public.leads, public.creator_applications to authenticated;
grant update (status, next_follow_up, notes, assigned_to) on table public.leads to authenticated;
grant update (status, notes) on table public.creator_applications to authenticated;
grant all on table public.leads, public.creator_applications to service_role;

create policy leads_select on public.leads for select to authenticated
  using ((select private.is_admin()));
create policy leads_update on public.leads for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy creator_applications_select on public.creator_applications for select
  to authenticated
  using ((select private.is_admin()));
create policy creator_applications_update on public.creator_applications for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
