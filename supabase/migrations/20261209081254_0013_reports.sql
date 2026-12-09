-- 0013_reports — manual campaign/SMM reports (D-08), schema.md "0010_reports".
--   reports, report_metrics, report_files, view report_metrics_calc, private bucket `reports`.
--   * Admin writes everything. Brands read only PUBLISHED reports of their own visible projects,
--     and only through brand_* RPCs for metrics/files. Creators: nothing.
--   * Cost rule (D-43): brand-facing CPV / cost per creator / ROAS use only what the brand is
--     billed: the agreed creator fee (campaign_creators.creator_fee) and the report's invoiced
--     totals (billed_creator_fees + billed_mira_fee). `internal_cost` and `notes` are Mira-only and
--     are never returned by a brand RPC. (schema.md's `spend` became `internal_cost`.)
--   * Brand label: creator code (never name/handle); post link once the deliverable is published.
--   * A published report is frozen (metrics/files locked) so the stored PDF matches the screen.
-- Additive only.

-- Tables ------------------------------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  period_start date not null,
  period_end date not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  summary text check (char_length(summary) <= 4000),
  highlights jsonb not null default '[]'::jsonb
    check (jsonb_typeof(highlights) = 'array' and jsonb_array_length(highlights) <= 10
           and pg_column_size(highlights) <= 6000),
  billed_creator_fees numeric(12, 2) check (billed_creator_fees >= 0),
  billed_mira_fee numeric(12, 2) check (billed_mira_fee >= 0),
  pdf_path text check (pdf_path ~ '^[0-9a-f-]{36}/report-[0-9a-f-]{36}\.pdf$'),
  published_at timestamptz,
  published_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start),
  check (status = 'draft' or (pdf_path is not null and published_at is not null))
);

create index reports_project_list_idx on public.reports (project_id, created_at desc, id desc);
create index reports_published_idx on public.reports (published_at desc, id desc)
  where status = 'published';
create index reports_published_by_idx on public.reports (published_by);

create table public.report_metrics (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  campaign_creator_id uuid references public.campaign_creators (id) on delete restrict,
  deliverable_id uuid references public.deliverables (id) on delete set null,
  platform public.platform,
  label text check (char_length(label) <= 120),
  views int check (views >= 0),
  reach int check (reach >= 0),
  impressions int check (impressions >= 0),
  likes int check (likes >= 0),
  comments int check (comments >= 0),
  shares int check (shares >= 0),
  saves int check (saves >= 0),
  link_clicks int check (link_clicks >= 0),
  profile_visits int check (profile_visits >= 0),
  promo_orders int check (promo_orders >= 0),
  promo_revenue numeric(14, 2) check (promo_revenue >= 0),
  -- Mira only: what this row really cost Mira (payout, boosting…). Never brand-facing.
  internal_cost numeric(12, 2) check (internal_cost >= 0),
  notes text check (char_length(notes) <= 1000),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (campaign_creator_id is not null or char_length(btrim(coalesce(label, ''))) > 0)
);

create index report_metrics_report_idx on public.report_metrics (report_id, sort, created_at);
create index report_metrics_cc_idx on public.report_metrics (campaign_creator_id);
create index report_metrics_deliverable_idx on public.report_metrics (deliverable_id);

create table public.report_files (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  storage_path text not null unique
    check (storage_path ~ '^[0-9a-f-]{36}/shot-[0-9a-f-]{36}\.jpg$'),
  caption text check (char_length(caption) <= 200),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create index report_files_report_idx on public.report_files (report_id, sort, created_at);

create trigger set_updated_at before update on public.reports
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.report_metrics
  for each row execute function private.set_updated_at();

-- Guards ------------------------------------------------------------------------------------------

-- Rows belong to the report's project, a report holds at most 300 rows, and a published report
-- is frozen (unpublish first).
create function private.guard_report_child()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report uuid := case when tg_op = 'DELETE' then old.report_id else new.report_id end;
  v_project uuid;
  v_status text;
begin
  select r.project_id, r.status into v_project, v_status from public.reports r where r.id = v_report;
  if v_status = 'published' then
    raise exception 'report is published' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.report_id <> old.report_id then
    raise exception 'report cannot change' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_table_name = 'report_metrics' then
    if new.campaign_creator_id is not null and not exists (
      select 1 from public.campaign_creators cc
      where cc.id = new.campaign_creator_id and cc.project_id = v_project) then
      raise exception 'creator is not on this project' using errcode = 'P0001';
    end if;
    if new.deliverable_id is not null and not exists (
      select 1 from public.deliverables d
      where d.id = new.deliverable_id and d.project_id = v_project) then
      raise exception 'deliverable is not on this project' using errcode = 'P0001';
    end if;
    if tg_op = 'INSERT'
       and (select count(*) from public.report_metrics m where m.report_id = v_report) >= 300 then
      raise exception 'too many rows' using errcode = 'P0001';
    end if;
  elsif tg_op = 'INSERT'
     and (select count(*) from public.report_files f where f.report_id = v_report) >= 30 then
    raise exception 'too many files' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger guard_report_metrics before insert or update or delete on public.report_metrics
  for each row execute function private.guard_report_child();
create trigger guard_report_files before insert or update or delete on public.report_files
  for each row execute function private.guard_report_child();

-- Publishing stamps who/when; the PDF must already be in the bucket under the report's folder.
-- A published report can only go back to draft (its content cannot change while published).
create function private.guard_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.project_id <> old.project_id then
    raise exception 'project cannot change' using errcode = 'P0001';
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status = 'draft') then
    if new.pdf_path is null or split_part(new.pdf_path, '/', 1) <> new.id::text
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'reports' and o.name = new.pdf_path) then
      raise exception 'upload the PDF first' using errcode = 'P0001';
    end if;
    new.published_at := now();
    new.published_by := (select auth.uid());
  elsif tg_op = 'UPDATE' and old.status = 'published' and new.status = 'published'
        and (new.title, new.period_start, new.period_end, new.summary, new.highlights,
             new.billed_creator_fees, new.billed_mira_fee, new.pdf_path)
            is distinct from
            (old.title, old.period_start, old.period_end, old.summary, old.highlights,
             old.billed_creator_fees, old.billed_mira_fee, old.pdf_path) then
    raise exception 'report is published' using errcode = 'P0001';
  elsif new.status = 'draft' then
    new.published_at := null;
    new.published_by := null;
  end if;
  return new;
end;
$$;

create trigger guard_report before insert or update on public.reports
  for each row execute function private.guard_report();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.reports enable row level security;
alter table public.report_metrics enable row level security;
alter table public.report_files enable row level security;

revoke all on table public.reports, public.report_metrics, public.report_files from anon, authenticated;
grant select, insert, update, delete on table public.reports, public.report_metrics, public.report_files
  to authenticated;
grant all on table public.reports, public.report_metrics, public.report_files to service_role;

-- reports carries no internal fields: brand members read their own published reports.
create policy reports_select on public.reports for select to authenticated
  using ((select private.is_admin())
         or (status = 'published' and (select private.can_see_project(project_id))));
create policy reports_insert on public.reports for insert to authenticated
  with check ((select private.is_admin()));
create policy reports_update on public.reports for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy reports_delete on public.reports for delete to authenticated
  using ((select private.is_admin()) and status = 'draft');

-- Metrics and files: admin only (brands use the RPCs below).
create policy report_metrics_select on public.report_metrics for select to authenticated
  using ((select private.is_admin()));
create policy report_metrics_insert on public.report_metrics for insert to authenticated
  with check ((select private.is_admin()));
create policy report_metrics_update on public.report_metrics for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy report_metrics_delete on public.report_metrics for delete to authenticated
  using ((select private.is_admin()));

create policy report_files_select on public.report_files for select to authenticated
  using ((select private.is_admin()));
create policy report_files_insert on public.report_files for insert to authenticated
  with check ((select private.is_admin()));
create policy report_files_update on public.report_files for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy report_files_delete on public.report_files for delete to authenticated
  using ((select private.is_admin()));

-- Admin view: brand-billed and internal figures side by side (RLS of the tables applies).
create view public.report_metrics_calc with (security_invoker = true) as
select
  m.*,
  cc.creator_fee as billed_fee,
  coalesce(m.likes, 0) + coalesce(m.comments, 0) + coalesce(m.shares, 0) + coalesce(m.saves, 0)
    as engagements,
  round((coalesce(m.likes, 0) + coalesce(m.comments, 0) + coalesce(m.shares, 0)
         + coalesce(m.saves, 0))::numeric / nullif(m.reach, 0) * 100, 2) as engagement_rate,
  round(cc.creator_fee / nullif(m.views, 0), 2) as billed_cpv,
  round(m.promo_revenue / nullif(cc.creator_fee, 0), 2) as billed_roas,
  round(m.internal_cost / nullif(m.views, 0), 2) as internal_cpv,
  round(m.promo_revenue / nullif(m.internal_cost, 0), 2) as internal_roas
from public.report_metrics m
left join public.campaign_creators cc on cc.id = m.campaign_creator_id;

revoke all on table public.report_metrics_calc from anon, authenticated;
grant select on table public.report_metrics_calc to authenticated;

-- Storage -----------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 10485760, array['image/jpeg', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Paths: {report_id}/shot-{uuid}.jpg and {report_id}/report-{uuid}.pdf, report must exist.
create function private.report_path_ok(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_name ~ '^[0-9a-f-]{36}/(shot-[0-9a-f-]{36}\.jpg|report-[0-9a-f-]{36}\.pdf)$'
    and exists (select 1 from public.reports r where r.id::text = split_part(p_name, '/', 1));
$$;

-- Admin reads everything; a brand member reads the PDF and screenshots of a published report of
-- their own visible project.
create function private.can_read_report_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1
    from public.reports r
    join public.projects p on p.id = r.project_id
    where r.id::text = split_part(p_name, '/', 1)
      and r.status = 'published'
      and p.visible_to_brand
      and p.brand_id in (select private.my_brand_ids())
      and (r.pdf_path = p_name
           or exists (select 1 from public.report_files f
                      where f.report_id = r.id and f.storage_path = p_name))
  );
$$;

revoke all on function private.report_path_ok(text), private.can_read_report_object(text) from public;
grant execute on function private.report_path_ok(text), private.can_read_report_object(text)
  to authenticated;

create policy reports_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'reports' and (select private.can_read_report_object(name)));
create policy reports_objects_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'reports'
    and (select private.is_admin())
    and (select private.report_path_ok(name))
  );
create policy reports_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'reports' and (select private.is_admin()));

-- Brand RPCs (admin may call them too: Preview and the PDF use exactly the brand's numbers) -------

-- Can the caller read this report the brand way? Admin: any report. Brand: published + own.
create function private.can_read_report(p_report uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1 from public.reports r
    join public.projects p on p.id = r.project_id
    where r.id = p_report and r.status = 'published'
      and p.visible_to_brand and p.brand_id in (select private.my_brand_ids())
  );
$$;

-- Published reports of the caller's brands, newest first (keyset on published_at, id).
create function private.brand_reports_page(p_project uuid, p_cursor jsonb, p_limit int)
returns table (
  id uuid, project_id uuid, project_title text, title text,
  period_start date, period_end date, published_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.project_id, p.title, r.title, r.period_start, r.period_end, r.published_at
  from public.reports r
  join public.projects p on p.id = r.project_id
  where r.status = 'published'
    and p.visible_to_brand
    and p.brand_id in (select private.my_brand_ids())
    and (p_project is null or r.project_id = p_project)
    and (p_cursor is null
         or (r.published_at, r.id) < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
  order by r.published_at desc, r.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- One report with brand-facing totals. Cost metrics use billed amounts only.
create function private.brand_report(p_report uuid)
returns table (
  id uuid, project_id uuid, project_title text, brand_name text, title text,
  period_start date, period_end date, status text, summary text, highlights jsonb,
  published_at timestamptz, has_pdf boolean,
  billed_creator_fees numeric, billed_mira_fee numeric, billed_total numeric,
  creators int, posts int, views bigint, reach bigint, impressions bigint, engagements bigint,
  link_clicks bigint, promo_orders bigint, promo_revenue numeric,
  engagement_rate numeric, cpv numeric, cost_per_creator numeric, roas numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.can_read_report(p_report) then
    return;
  end if;
  return query
    with r as (
      select r.*, p.title as project_title, b.name as brand_name,
             r.billed_creator_fees + r.billed_mira_fee as billed_total
      from public.reports r
      join public.projects p on p.id = r.project_id
      join public.brands b on b.id = p.brand_id
      where r.id = p_report
    ), m as (
      select count(distinct mm.campaign_creator_id)::int as creators,
             count(*)::int as posts,
             coalesce(sum(mm.views), 0)::bigint as views,
             coalesce(sum(mm.reach), 0)::bigint as reach,
             coalesce(sum(mm.impressions), 0)::bigint as impressions,
             coalesce(sum(coalesce(mm.likes, 0) + coalesce(mm.comments, 0)
                          + coalesce(mm.shares, 0) + coalesce(mm.saves, 0)), 0)::bigint as engagements,
             coalesce(sum(mm.link_clicks), 0)::bigint as link_clicks,
             coalesce(sum(mm.promo_orders), 0)::bigint as promo_orders,
             coalesce(sum(mm.promo_revenue), 0)::numeric as promo_revenue
      from public.report_metrics mm where mm.report_id = p_report
    )
    select r.id, r.project_id, r.project_title, r.brand_name, r.title,
           r.period_start, r.period_end, r.status, r.summary, r.highlights,
           r.published_at, r.pdf_path is not null,
           r.billed_creator_fees, r.billed_mira_fee, r.billed_total,
           m.creators, m.posts, m.views, m.reach, m.impressions, m.engagements,
           m.link_clicks, m.promo_orders, m.promo_revenue,
           round(m.engagements::numeric / nullif(m.reach, 0) * 100, 2),
           round(r.billed_total / nullif(m.views, 0), 2),
           round(r.billed_total / nullif(m.creators, 0), 0),
           round(m.promo_revenue / nullif(r.billed_total, 0), 2)
    from r cross join m;
end;
$$;

-- Rows of a report for the brand: creator code (never name/handle), post link once published,
-- billed creator fee only. No internal_cost, notes, creator ids or campaign creator ids.
create function private.brand_report_metrics(p_report uuid)
returns table (
  id uuid, label text, post_url text, platform public.platform,
  views int, reach int, impressions int, likes int, comments int, shares int, saves int,
  link_clicks int, profile_visits int, promo_orders int, promo_revenue numeric,
  creator_fee numeric, engagement_rate numeric, cpv numeric, roas numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not private.can_read_report(p_report) then
    return;
  end if;
  return query
    select m.id,
           coalesce(c.code, m.label),
           coalesce(
             (select d.published_url from public.deliverables d
              where d.id = m.deliverable_id and d.status = 'published'),
             (select d.published_url from public.deliverables d
              where m.deliverable_id is null and m.campaign_creator_id is not null
                and d.campaign_creator_id = m.campaign_creator_id and d.status = 'published'
                and d.published_url is not null
                and (m.platform is null or d.platform = m.platform)
              order by d.published_at nulls last, d.id limit 1)),
           m.platform, m.views, m.reach, m.impressions, m.likes, m.comments, m.shares, m.saves,
           m.link_clicks, m.profile_visits, m.promo_orders, m.promo_revenue,
           cc.creator_fee,
           round((coalesce(m.likes, 0) + coalesce(m.comments, 0) + coalesce(m.shares, 0)
                  + coalesce(m.saves, 0))::numeric / nullif(m.reach, 0) * 100, 2),
           round(cc.creator_fee / nullif(m.views, 0), 2),
           round(m.promo_revenue / nullif(cc.creator_fee, 0), 2)
    from public.report_metrics m
    left join public.campaign_creators cc on cc.id = m.campaign_creator_id
    left join public.creators c on c.id = cc.creator_id
    where m.report_id = p_report
    order by m.sort, m.created_at, m.id;
end;
$$;

create function private.brand_report_files(p_report uuid)
returns table (id uuid, storage_path text, caption text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.storage_path, f.caption
  from public.report_files f
  where f.report_id = p_report and private.can_read_report(p_report)
  order by f.sort, f.created_at, f.id;
$$;

-- PDF path for download (the client signs it; storage RLS checks again).
create function private.brand_report_pdf(p_report uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.pdf_path from public.reports r
  where r.id = p_report and r.status = 'published' and private.can_read_report(p_report);
$$;

revoke all on function
  private.guard_report_child(), private.guard_report(), private.can_read_report(uuid),
  private.brand_reports_page(uuid, jsonb, int), private.brand_report(uuid),
  private.brand_report_metrics(uuid), private.brand_report_files(uuid), private.brand_report_pdf(uuid)
from public;
grant execute on function
  private.can_read_report(uuid),
  private.brand_reports_page(uuid, jsonb, int), private.brand_report(uuid),
  private.brand_report_metrics(uuid), private.brand_report_files(uuid), private.brand_report_pdf(uuid)
to authenticated;

-- Public wrappers (security invoker; the private functions do the checks) -------------------------

create function public.brand_reports_page(
  p_project uuid default null, p_cursor jsonb default null, p_limit int default 30
)
returns table (
  id uuid, project_id uuid, project_title text, title text,
  period_start date, period_end date, published_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_reports_page(p_project, p_cursor, p_limit); $$;

create function public.brand_report(p_report uuid)
returns table (
  id uuid, project_id uuid, project_title text, brand_name text, title text,
  period_start date, period_end date, status text, summary text, highlights jsonb,
  published_at timestamptz, has_pdf boolean,
  billed_creator_fees numeric, billed_mira_fee numeric, billed_total numeric,
  creators int, posts int, views bigint, reach bigint, impressions bigint, engagements bigint,
  link_clicks bigint, promo_orders bigint, promo_revenue numeric,
  engagement_rate numeric, cpv numeric, cost_per_creator numeric, roas numeric
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_report(p_report); $$;

create function public.brand_report_metrics(p_report uuid)
returns table (
  id uuid, label text, post_url text, platform public.platform,
  views int, reach int, impressions int, likes int, comments int, shares int, saves int,
  link_clicks int, profile_visits int, promo_orders int, promo_revenue numeric,
  creator_fee numeric, engagement_rate numeric, cpv numeric, roas numeric
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_report_metrics(p_report); $$;

create function public.brand_report_files(p_report uuid)
returns table (id uuid, storage_path text, caption text)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_report_files(p_report); $$;

create function public.brand_report_pdf(p_report uuid)
returns text
language sql stable security invoker set search_path = ''
as $$ select private.brand_report_pdf(p_report); $$;

revoke all on function
  public.brand_reports_page(uuid, jsonb, int), public.brand_report(uuid),
  public.brand_report_metrics(uuid), public.brand_report_files(uuid), public.brand_report_pdf(uuid)
from public, anon;
grant execute on function
  public.brand_reports_page(uuid, jsonb, int), public.brand_report(uuid),
  public.brand_report_metrics(uuid), public.brand_report_files(uuid), public.brand_report_pdf(uuid)
to authenticated;
