-- P04: creators (non-identifying data) and creator_private (identity, contact, payout).
--
-- creators:        admin all; a creator reads their own row and edits only niches, content_styles,
--                  city. Brands get no policy here (the shortlist policy arrives in 0008, and brands
--                  only ever see creators through the brand_shortlist RPC columns).
-- creator_private: admin all; a creator reads their own row and edits only their contact + payout
--                  fields (phone, email, payout_method, payout_account). No brand policy, ever.
-- Column limits for non-admins are enforced by triggers, because admins share the same DB role.

create table public.creators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles (id) on delete set null,
  code text not null unique check (code ~ '^[A-Z]{2}-[0-9]{2,}$'),
  city text check (char_length(city) <= 80),
  niches text[] not null default '{}' check (cardinality(niches) <= 12),
  platforms public.platform[] not null default '{}',
  tier text check (tier in ('nano', 'micro', 'macro')),
  follower_range text check (char_length(follower_range) <= 40),
  engagement_rate numeric(5,2) check (engagement_rate between 0 and 100),
  audience_women_pct int check (audience_women_pct between 0 and 100),
  audience_top_cities text[] not null default '{}' check (cardinality(audience_top_cities) <= 10),
  content_styles text[] not null default '{}' check (cardinality(content_styles) <= 12),
  vetted boolean not null default false,
  status text not null default 'active' check (status in ('applicant', 'active', 'paused', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index creators_status_code_idx on public.creators (status, code);

create table public.creator_private (
  creator_id uuid primary key references public.creators (id) on delete cascade,
  legal_name text check (char_length(legal_name) <= 120),
  instagram_handle text check (char_length(instagram_handle) <= 60),
  tiktok_handle text check (char_length(tiktok_handle) <= 60),
  youtube_url text check (char_length(youtube_url) <= 300),
  followers_exact jsonb check (followers_exact is null or pg_column_size(followers_exact) <= 1024),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 254),
  payout_method text check (payout_method in ('jazzcash', 'easypaisa', 'bank', 'payoneer')),
  payout_account jsonb check (payout_account is null or pg_column_size(payout_account) <= 2048),
  cnic_last4 text check (cnic_last4 ~ '^[0-9]{4}$'),
  rate_card jsonb check (rate_card is null or pg_column_size(rate_card) <= 4096),
  admin_notes text check (char_length(admin_notes) <= 8000),
  rating int check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.creators
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.creator_private
  for each row execute function private.set_updated_at();

-- Helpers -----------------------------------------------------------------------------------------

create function private.my_creator_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id
  from public.creators c
  join public.profiles p on p.id = c.user_id
  where c.user_id = (select auth.uid()) and p.status = 'active';
$$;

revoke all on function private.my_creator_id() from public;
grant execute on function private.my_creator_id() to authenticated;

-- City → code prefix + next number: Lahore → 'LH-08'.
create function private.next_creator_code(p_city text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  prefix text := case lower(btrim(coalesce(p_city, '')))
    when 'lahore' then 'LH'
    when 'karachi' then 'KR'
    when 'islamabad' then 'IS'
    when 'rawalpindi' then 'RW'
    when 'faisalabad' then 'FS'
    else 'XX'
  end;
  next_no int;
begin
  -- One code per prefix at a time, so two inserts never pick the same number.
  perform pg_advisory_xact_lock(hashtext('creator_code:' || prefix));
  select coalesce(max(split_part(code, '-', 2)::int), 0) + 1 into next_no
  from public.creators
  where code like prefix || '-%';
  return prefix || '-' || lpad(next_no::text, 2, '0');
end;
$$;
revoke all on function private.next_creator_code(text) from public;

-- Codes are always generated and never change.
create function private.set_creator_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.code := private.next_creator_code(new.city);
  elsif new.code is distinct from old.code then
    raise exception 'code cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.set_creator_code() from public;

create trigger set_creator_code before insert or update on public.creators
  for each row execute function private.set_creator_code();

-- Non-admins (a creator on their own row) may change only these columns.
-- auth.uid() is null for the SQL editor and the secret key: trusted, as in 0002.
create function private.protect_creator_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed text[] := case tg_table_name
    when 'creators' then array['niches', 'content_styles', 'city', 'updated_at']
    else array['phone', 'email', 'payout_method', 'payout_account', 'updated_at']
  end;
  changed text;
begin
  if auth.uid() is null or private.is_admin() then
    return new;
  end if;
  select string_agg(n.key, ', ') into changed
  from jsonb_each(to_jsonb(new)) n
  join jsonb_each(to_jsonb(old)) o using (key)
  where n.value is distinct from o.value and n.key <> all (allowed);
  if changed is not null then
    raise exception 'not allowed to change: %', changed using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.protect_creator_columns() from public;

create trigger protect_creator_columns before update on public.creators
  for each row execute function private.protect_creator_columns();
create trigger protect_creator_columns before update on public.creator_private
  for each row execute function private.protect_creator_columns();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.creators enable row level security;
alter table public.creator_private enable row level security;

revoke all on table public.creators, public.creator_private from anon, authenticated;
grant select, insert, update, delete on table public.creators, public.creator_private
  to authenticated;
grant all on table public.creators, public.creator_private to service_role;

create policy creators_select on public.creators for select to authenticated
  using ((select private.is_admin()) or id = (select private.my_creator_id()));
create policy creators_insert on public.creators for insert to authenticated
  with check ((select private.is_admin()));
create policy creators_update on public.creators for update to authenticated
  using ((select private.is_admin()) or id = (select private.my_creator_id()))
  with check ((select private.is_admin()) or id = (select private.my_creator_id()));
create policy creators_delete on public.creators for delete to authenticated
  using ((select private.is_admin()));

create policy creator_private_select on public.creator_private for select to authenticated
  using ((select private.is_admin()) or creator_id = (select private.my_creator_id()));
create policy creator_private_insert on public.creator_private for insert to authenticated
  with check ((select private.is_admin()));
create policy creator_private_update on public.creator_private for update to authenticated
  using ((select private.is_admin()) or creator_id = (select private.my_creator_id()))
  with check ((select private.is_admin()) or creator_id = (select private.my_creator_id()));
create policy creator_private_delete on public.creator_private for delete to authenticated
  using ((select private.is_admin()));

-- Storage: avatars (public read by URL; each user writes only in their own folder `<uid>/…`) --------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars'
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
