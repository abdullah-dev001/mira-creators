create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  status public.account_status not null default 'pending',
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 30),
  avatar_url text check (char_length(avatar_url) <= 2000),
  must_change_password boolean not null default false,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helpers -----------------------------------------------------------------------------------------

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and status = 'active'
  );
$$;

create function private.my_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create function private.is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'active'
  );
$$;

revoke all on function private.is_admin(), private.my_role(), private.is_active() from public;
grant execute on function private.is_admin(), private.my_role(), private.is_active() to authenticated;

-- Signup ------------------------------------------------------------------------------------------

-- Signup metadata is user input: only 'brand' is honoured, everything else becomes 'creator'.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, status, full_name)
  values (
    new.id,
    case when new.raw_user_meta_data ->> 'role' = 'brand'
      then 'brand'::public.app_role
      else 'creator'::public.app_role
    end,
    'pending',
    nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 120), '')
  );
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Protected columns -------------------------------------------------------------------------------

-- auth.uid() is null for the SQL editor, the secret key and Supabase Auth itself: those are trusted.
-- For a signed-in user: nobody changes their own role, status or password flag (admins included);
-- only an active admin changes them for someone else.
create function private.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    return new;
  end if;

  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'id and created_at cannot be changed' using errcode = '42501';
  end if;

  if (new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.must_change_password is distinct from old.must_change_password)
    and (old.id = caller or not private.is_admin())
  then
    raise exception 'not allowed to change role, status or must_change_password'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
revoke all on function private.protect_profile_columns() from public;

create trigger protect_profile_columns before update on public.profiles
  for each row execute function private.protect_profile_columns();

create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- The only way a user clears must_change_password: actually changing the password.
-- Anyone setting a temporary password must set the flag AFTER writing the password.
create function private.clear_must_change_password()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set must_change_password = false
  where id = new.id and must_change_password;
  return new;
end;
$$;
revoke all on function private.clear_must_change_password() from public;

create trigger on_auth_user_password_changed after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function private.clear_must_change_password();

-- RLS ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
-- No insert or delete from the client: rows come from the signup trigger and go with the auth user.
grant select, update on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

create policy app_settings_select on public.app_settings for select to authenticated
  using ((select private.is_admin()));

create policy app_settings_update on public.app_settings for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
