-- LAUNCH step: copy the REAL data out of DEV into CSV files in launch-data/ (git-ignored).
-- DEV is only READ: the script writes nothing but temp tables and ends with ROLLBACK.
-- Run from the project folder:  mkdir -p launch-data && psql "$DEV_DB" -f scripts/launch/export-dev.sql
--
-- What goes to PROD: all leads, all creator applications, app settings, and ONLY the brands and
-- creators whose ids you paste below (+ their services, private details and admin notes).
-- Never: logins, projects, campaigns, messages, files, invoices, test accounts, and nothing made by
-- the automated e2e tests (names starting "E2E-", logins/emails e2e-*@mira.dev).
\set ON_ERROR_STOP on
\pset pager off

-- >>> EDIT THESE TWO LINES: ids from review-dev.sql, comma separated, inside the braces. <<<
select set_config('mira.real_brands', '{}', false);
select set_config('mira.real_creators', '{}', false);

begin;

create temp table x_brands as
  select * from public.brands where id = any (current_setting('mira.real_brands')::uuid[]);
create temp table x_creators as
  select * from public.creators where id = any (current_setting('mira.real_creators')::uuid[]);

-- Safety net: refuse anything that looks like test data.
do $$
declare bad text;
begin
  select string_agg(name, ', ') into bad from x_brands b
  where b.name ilike 'test%' or b.name ilike 'e2e-%'
     or exists (select 1 from public.brand_members m join auth.users u on u.id = m.user_id
                where m.brand_id = b.id and u.email ilike '%@mira.dev')
     or exists (select 1 from public.projects p where p.brand_id = b.id and p.title ilike 'test%');
  if bad is not null then raise exception 'These brands look like test data: %', bad; end if;
  select string_agg(c.code, ', ') into bad from x_creators c
  left join auth.users u on u.id = c.user_id
  left join public.creator_private p on p.creator_id = c.id
  where u.email ilike '%@mira.dev' or coalesce(p.legal_name, '') ilike 'test%'
     or coalesce(p.legal_name, '') ilike 'e2e-%' or coalesce(p.email, '') ilike 'e2e-%';
  if bad is not null then raise exception 'These creators look like test data: %', bad; end if;
end;
$$;

-- Logins are NOT copied: PROD users get fresh ones with "Create login".
update x_creators set user_id = null;
-- Logos live in DEV storage: upload them again on PROD (Brands → logo).
update x_brands set logo_url = null;

-- e2e test rows (E2E-… names, e2e-…@mira.dev emails) never leave DEV.
create temp table x_leads as select * from public.leads l
  where not (l.name ilike 'e2e-%' or coalesce(l.company, '') ilike 'e2e-%'
             or coalesce(l.email, '') ilike 'e2e-%@mira.dev');
update x_leads set assigned_to = null;
update x_leads set brand_id = null where brand_id is not null and brand_id not in (select id from x_brands);

create temp table x_applications as select * from public.creator_applications a
  where not (a.full_name ilike 'e2e-%' or coalesce(a.email, '') ilike 'e2e-%@mira.dev'
             or coalesce(a.instagram_handle, '') ilike '%e2e\_%');
update x_applications set creator_id = null
  where creator_id is not null and creator_id not in (select id from x_creators);

\copy (select * from x_brands) to 'launch-data/brands.csv' with (format csv, header true)
\copy (select * from public.brand_services where brand_id in (select id from x_brands)) to 'launch-data/brand_services.csv' with (format csv, header true)
\copy (select * from x_creators) to 'launch-data/creators.csv' with (format csv, header true)
\copy (select * from public.creator_private where creator_id in (select id from x_creators)) to 'launch-data/creator_private.csv' with (format csv, header true)
\copy (select * from public.creator_admin where creator_id in (select id from x_creators)) to 'launch-data/creator_admin.csv' with (format csv, header true)
\copy (select * from x_leads) to 'launch-data/leads.csv' with (format csv, header true)
\copy (select * from x_applications) to 'launch-data/creator_applications.csv' with (format csv, header true)
\copy (select * from public.app_settings) to 'launch-data/app_settings.csv' with (format csv, header true)

select (select count(*) from x_brands) as brands, (select count(*) from x_creators) as creators,
       (select count(*) from x_leads) as leads, (select count(*) from x_applications) as applications;
rollback;
