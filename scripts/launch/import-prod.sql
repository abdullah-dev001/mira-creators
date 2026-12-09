-- LAUNCH step: load the CSV files from export-dev.sql into PROD. All or nothing: any error and
-- nothing is kept. Run from the project folder:  psql "$PROD_DB" -f scripts/launch/import-prod.sql
-- Run it ONCE, on the empty PROD database (after all migrations, before real users sign up).
\set ON_ERROR_STOP on
\pset pager off

begin;
-- Copy rows exactly as they are on DEV: skip triggers (creator codes, "new lead" notifications,
-- timestamps). Foreign keys are still checked.
set local session_replication_role = replica;

\copy public.brands from 'launch-data/brands.csv' with (format csv, header true)
\copy public.brand_services from 'launch-data/brand_services.csv' with (format csv, header true)
\copy public.creators from 'launch-data/creators.csv' with (format csv, header true)
\copy public.creator_private from 'launch-data/creator_private.csv' with (format csv, header true)
\copy public.creator_admin from 'launch-data/creator_admin.csv' with (format csv, header true)
\copy public.leads from 'launch-data/leads.csv' with (format csv, header true)
\copy public.creator_applications from 'launch-data/creator_applications.csv' with (format csv, header true)

-- Settings: DEV values win over the seed defaults.
create temp table x_settings (like public.app_settings) on commit drop;
\copy x_settings from 'launch-data/app_settings.csv' with (format csv, header true)
insert into public.app_settings select * from x_settings
on conflict (key) do update set value = excluded.value;

select (select count(*) from public.brands) as brands, (select count(*) from public.creators) as creators,
       (select count(*) from public.leads) as leads,
       (select count(*) from public.creator_applications) as applications;
commit;
