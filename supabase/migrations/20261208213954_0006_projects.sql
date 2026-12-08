-- P06: projects for all 7 services, their stages and stage history.
-- Brands read their own brand's visible projects; only an active admin writes.
-- Internal fields (creator fee budget, agency fee, internal notes) are not granted to clients at
-- all: admin reads them with admin_project_internal(). Creators get access in 0008.

-- Stages ------------------------------------------------------------------------------------------
-- The one place the stage lists live. The app reads them with project_stages().

create function public.project_stages(p_service public.service_key)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_service
    when 'influencer' then
      array['brief', 'proposal', 'shortlist', 'contracting', 'drafts', 'live', 'report', 'closed']
    when 'smm' then
      array['onboarding', 'calendar', 'production', 'approval', 'scheduled', 'reporting']
    when 'ugc' then
      array['brief', 'scripting', 'shooting', 'editing', 'review', 'delivered']
    else
      array['discovery', 'design', 'build', 'review', 'launched', 'maintenance']
  end;
$$;

revoke all on function public.project_stages(public.service_key) from public, anon;
grant execute on function public.project_stages(public.service_key) to authenticated;

create function private.valid_stage(p_service public.service_key, p_stage text)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$ select p_stage = any (public.project_stages(p_service)); $$;

revoke all on function private.valid_stage(public.service_key, text) from public;

-- Tables ------------------------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete restrict,
  service_key public.service_key not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  status public.project_status not null default 'draft',
  stage text not null,
  start_date date,
  due_date date,
  owner_id uuid references public.profiles (id) on delete set null,
  brief jsonb not null default '{}'::jsonb
    check (jsonb_typeof(brief) = 'object' and pg_column_size(brief) <= 20000),
  budget_creator_fees numeric(12, 2) check (budget_creator_fees >= 0),
  agency_fee_pct numeric(5, 2) not null default 20 check (agency_fee_pct between 0 and 100),
  agency_fee_min numeric(12, 2) not null default 20000 check (agency_fee_min >= 0),
  internal_notes text check (char_length(internal_notes) <= 8000),
  visible_to_brand boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date is null or start_date is null or due_date >= start_date)
);

create index projects_brand_idx on public.projects (brand_id, status);
create index projects_owner_idx on public.projects (owner_id);
create index projects_service_idx on public.projects (service_key, status);

create table public.project_stage_history (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  from_stage text,
  to_stage text not null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

create index project_stage_history_project_idx on public.project_stage_history (project_id, changed_at);
create index project_stage_history_changed_by_idx on public.project_stage_history (changed_by);

create trigger set_updated_at before update on public.projects
  for each row execute function private.set_updated_at();

-- Triggers: default stage + slug, stage check, history ----------------------------------------------

create function private.prepare_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  if tg_op = 'UPDATE' and new.service_key is distinct from old.service_key then
    raise exception 'service cannot change' using errcode = '22023';
  end if;
  if new.stage is null then
    new.stage := (public.project_stages(new.service_key))[1];
  end if;
  if not private.valid_stage(new.service_key, new.stage) then
    raise exception 'invalid stage % for %', new.stage, new.service_key using errcode = '22023';
  end if;
  if new.slug is null or new.slug = '' then
    base := left(btrim(regexp_replace(lower(new.title), '[^a-z0-9]+', '-', 'g'), '-'), 70);
    if base = '' then base := 'project'; end if;
    candidate := base;
    while exists (select 1 from public.projects where slug = candidate and id <> new.id) loop
      n := n + 1;
      candidate := base || '-' || n;
    end loop;
    new.slug := candidate;
  end if;
  return new;
end;
$$;

create function private.log_project_stage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.project_stage_history (project_id, from_stage, to_stage, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.stage end, new.stage, (select auth.uid()));
  end if;
  return null;
end;
$$;

revoke all on function private.prepare_project(), private.log_project_stage() from public;

create trigger prepare_project before insert or update on public.projects
  for each row execute function private.prepare_project();
create trigger log_project_stage after insert or update of stage on public.projects
  for each row execute function private.log_project_stage();

-- Helper ------------------------------------------------------------------------------------------

create function private.can_see_project(p_project uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1 from public.projects p
    where p.id = p_project
      and p.visible_to_brand
      and p.brand_id in (select private.my_brand_ids())
  );
$$;

revoke all on function private.can_see_project(uuid) from public;
grant execute on function private.can_see_project(uuid) to authenticated;

-- RLS ---------------------------------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.project_stage_history enable row level security;

revoke all on table public.projects, public.project_stage_history from anon, authenticated;
grant select (id, brand_id, service_key, title, slug, status, stage, start_date, due_date, owner_id,
              brief, visible_to_brand, archived_at, created_at, updated_at)
  on table public.projects to authenticated;
grant insert, update, delete on table public.projects to authenticated;
grant select on table public.project_stage_history to authenticated;
grant all on table public.projects, public.project_stage_history to service_role;

create policy projects_select on public.projects for select to authenticated
  using (
    (select private.is_admin())
    or (visible_to_brand and brand_id in (select private.my_brand_ids()))
  );
create policy projects_insert on public.projects for insert to authenticated
  with check ((select private.is_admin()));
create policy projects_update on public.projects for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy projects_delete on public.projects for delete to authenticated
  using ((select private.is_admin()));

create policy project_stage_history_select on public.project_stage_history for select
  to authenticated using ((select private.can_see_project(project_id)));

-- Admin read of internal fields ---------------------------------------------------------------------

create function private.admin_project_internal(p_project uuid)
returns table (
  budget_creator_fees numeric,
  agency_fee_pct numeric,
  agency_fee_min numeric,
  internal_notes text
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
    select p.budget_creator_fees, p.agency_fee_pct, p.agency_fee_min, p.internal_notes
    from public.projects p where p.id = p_project;
end;
$$;

revoke all on function private.admin_project_internal(uuid) from public;
grant execute on function private.admin_project_internal(uuid) to authenticated;

create function public.admin_project_internal(p_project uuid)
returns table (
  budget_creator_fees numeric,
  agency_fee_pct numeric,
  agency_fee_min numeric,
  internal_notes text
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.admin_project_internal(p_project); $$;

revoke all on function public.admin_project_internal(uuid) from public, anon;
grant execute on function public.admin_project_internal(uuid) to authenticated;
