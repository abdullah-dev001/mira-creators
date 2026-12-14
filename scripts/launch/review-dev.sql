-- LAUNCH step: list every brand and creator on DEV so you can pick the REAL ones.
-- Read only. Run:  psql "$DEV_DB" -f scripts/launch/review-dev.sql
-- "looks_like_test" is only a hint (a @mira.dev login, or a name/project starting with "Test" or "E2E-").
\pset pager off

select 'brand' as kind, b.id, b.name, b.city, b.status, b.created_at::date as created,
  (b.name ilike 'test%' or b.name ilike 'e2e-%'
   or exists (select 1 from public.brand_members m join auth.users u on u.id = m.user_id
              where m.brand_id = b.id and u.email ilike '%@mira.dev')
   or exists (select 1 from public.projects p where p.brand_id = b.id and p.title ilike 'test%'))
    as looks_like_test
from public.brands b
order by looks_like_test, b.created_at;

select 'creator' as kind, c.id, c.code, c.city, c.status, c.created_at::date as created,
  p.legal_name, p.instagram_handle,
  (coalesce(p.legal_name, '') ilike 'test%' or coalesce(p.legal_name, '') ilike 'e2e-%'
   or u.email ilike '%@mira.dev') as looks_like_test
from public.creators c
left join public.creator_private p on p.creator_id = c.id
left join auth.users u on u.id = c.user_id
order by looks_like_test, c.created_at;

select (select count(*) from public.leads) as leads,
       (select count(*) from public.leads where name ilike 'e2e-%' or company ilike 'e2e-%'
          or email ilike 'e2e-%@mira.dev') as e2e_leads_not_copied,
       (select count(*) from public.creator_applications) as creator_applications,
       (select count(*) from public.creator_applications where full_name ilike 'e2e-%'
          or email ilike 'e2e-%@mira.dev') as e2e_applications_not_copied;
