-- P04: foreign keys deferred from Step 5 (0005_website_leads), and admin account tools.
-- Additive only: every linked column was null on DEV when this was written.

alter table public.leads
  add constraint leads_brand_id_fkey
    foreign key (brand_id) references public.brands (id) on delete set null,
  add constraint leads_assigned_to_fkey
    foreign key (assigned_to) references public.profiles (id) on delete set null;
alter table public.creator_applications
  add constraint creator_applications_creator_id_fkey
    foreign key (creator_id) references public.creators (id) on delete set null;

create index leads_brand_id_idx on public.leads (brand_id);
create index leads_assigned_to_idx on public.leads (assigned_to);
create index creator_applications_creator_id_idx on public.creator_applications (creator_id);

-- Pending accounts (with login email, which lives in auth.users) ----------------------------------

create function private.admin_pending_accounts()
returns table (
  id uuid,
  role public.app_role,
  full_name text,
  phone text,
  email text,
  created_at timestamptz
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
    select p.id, p.role, p.full_name, p.phone, u.email::text, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.status = 'pending'
    order by p.created_at;
end;
$$;
revoke all on function private.admin_pending_accounts() from public;
grant execute on function private.admin_pending_accounts() to authenticated;

create function public.admin_pending_accounts()
returns table (
  id uuid,
  role public.app_role,
  full_name text,
  phone text,
  email text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.admin_pending_accounts(); $$;
revoke all on function public.admin_pending_accounts() from public, anon;
grant execute on function public.admin_pending_accounts() to authenticated;

-- Approve a pending account and link it, in one transaction --------------------------------------
-- Security invoker: RLS and protect_profile_columns still apply, so an admin can never approve or
-- change their own account, and non-admins are refused by the policies as well as the check below.
-- brand:   p_brand_id required (an existing brand) → brand_members row.
-- creator: p_creator_id links an existing creator without a login; when null, a new creators row is
--          made (code from p_city) with an empty creator_private row.

create function public.admin_approve_account(
  p_user uuid,
  p_brand_id uuid default null,
  p_creator_id uuid default null,
  p_city text default null
)
returns void
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_role public.app_role;
  v_creator uuid;
begin
  if not (select private.is_admin()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select role into v_role from public.profiles where id = p_user and status = 'pending';
  if v_role is null then
    raise exception 'account is not pending' using errcode = 'P0002';
  end if;

  if v_role = 'brand' then
    if p_brand_id is null then
      raise exception 'brand required' using errcode = '22023';
    end if;
    insert into public.brand_members (brand_id, user_id) values (p_brand_id, p_user)
    on conflict do nothing;
  elsif v_role = 'creator' then
    if p_creator_id is null then
      insert into public.creators (user_id, city, code)
      values (p_user, nullif(btrim(p_city), ''), 'XX-00')  -- code is replaced by the trigger
      returning id into v_creator;
      insert into public.creator_private (creator_id) values (v_creator);
    else
      update public.creators set user_id = p_user
      where id = p_creator_id and user_id is null
      returning id into v_creator;
      if v_creator is null then
        raise exception 'creator already has a login' using errcode = '23505';
      end if;
    end if;
  else
    raise exception 'admins are not approved here' using errcode = '42501';
  end if;

  update public.profiles set status = 'active' where id = p_user;
end;
$$;
revoke all on function public.admin_approve_account(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.admin_approve_account(uuid, uuid, uuid, text) to authenticated;
