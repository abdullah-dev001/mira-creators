-- FAKE demo data: 3 brands, 10 creators with private rows (P04).
-- NOT part of seed.sql on purpose: DEV holds real data and must never get this.
-- Only for a fresh, empty database (e.g. a future local or preview DB):
--   psql "$DB_URL" -f supabase/seed-fake.sql
-- Creator codes are generated from the city by the database.

insert into public.brands (name, slug, industry, city, website, instagram_url, status, notes_internal)
values
  ('Demo Lawn Co', 'demo-lawn-co', 'lawn', 'Lahore', 'https://example.com', null, 'active', 'Fake brand for demos.'),
  ('Demo Pret Studio', 'demo-pret-studio', 'pret', 'Karachi', null, null, 'active', null),
  ('Demo Skin Lab', 'demo-skin-lab', 'skincare', 'Islamabad', null, null, 'lead', null)
on conflict (slug) do nothing;

with c as (
  insert into public.creators
    (code, city, niches, platforms, tier, follower_range, engagement_rate, audience_women_pct,
     audience_top_cities, content_styles, vetted, status)
  select 'XX-00', v.city, v.niches, v.platforms::public.platform[], v.tier, v.range, v.er, v.women,
         v.cities, v.styles, v.vetted, 'active'
  from (values
    ('Lahore', '{lawn,grwm}'::text[], '{instagram,tiktok}', 'micro', '25k–40k', 4.8, 82, '{Lahore,Karachi}'::text[], '{grwm,try-on}'::text[], true, 1),
    ('Lahore', '{skincare,makeup}', '{instagram}', 'nano', '5k–10k', 6.1, 90, '{Lahore}', '{review}', true, 2),
    ('Karachi', '{pret,lawn}', '{instagram,youtube}', 'macro', '150k–200k', 2.9, 75, '{Karachi,Lahore}', '{lookbook}', true, 3),
    ('Karachi', '{ugc}', '{tiktok}', 'nano', '8k–12k', 7.4, 68, '{Karachi}', '{ugc,voiceover}', false, 4),
    ('Islamabad', '{skincare}', '{instagram,tiktok}', 'micro', '40k–60k', 3.8, 85, '{Islamabad,Rawalpindi}', '{routine}', true, 5),
    ('Rawalpindi', '{grwm,makeup}', '{tiktok}', 'micro', '30k–45k', 5.2, 88, '{Rawalpindi,Islamabad}', '{grwm}', false, 6),
    ('Faisalabad', '{lawn}', '{instagram}', 'nano', '10k–15k', 5.9, 91, '{Faisalabad,Lahore}', '{try-on}', false, 7),
    ('Lahore', '{pret,grwm}', '{instagram,tiktok}', 'micro', '50k–70k', 4.1, 80, '{Lahore}', '{lookbook,grwm}', true, 8),
    ('Multan', '{ugc,skincare}', '{tiktok,instagram}', 'nano', '3k–6k', 8.0, 70, '{Multan}', '{ugc}', false, 9),
    ('Karachi', '{makeup}', '{youtube,instagram}', 'micro', '60k–90k', 3.3, 87, '{Karachi}', '{tutorial}', true, 10)
  ) as v(city, niches, platforms, tier, range, er, women, cities, styles, vetted, n)
  order by v.n
  returning id, code
)
insert into public.creator_private (creator_id, legal_name, instagram_handle, phone, email, payout_method, rating)
select c.id, 'Demo Creator ' || c.code, 'demo_' || lower(replace(c.code, '-', '_')),
       '+92300000' || lpad((row_number() over (order by c.code))::text, 4, '0'),
       lower(replace(c.code, '-', '')) || '@example.invalid', 'jazzcash', 4
from c;
