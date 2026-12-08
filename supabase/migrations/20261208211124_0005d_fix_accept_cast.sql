-- Lint fix for 0005c: typed empty array in admin_accept_application (no behaviour change).
create or replace function private.admin_accept_application(p_application uuid, p_city text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_app public.creator_applications;
  v_creator uuid;
  v_platforms public.platform[] := '{}'::public.platform[];
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v_app from public.creator_applications where id = p_application for update;
  if not found then
    raise exception 'application not found' using errcode = 'P0002';
  end if;
  if v_app.creator_id is not null then
    raise exception 'already accepted' using errcode = '23505';
  end if;

  if nullif(btrim(v_app.instagram_handle), '') is not null then
    v_platforms := v_platforms || 'instagram'::public.platform;
  end if;
  if nullif(btrim(v_app.tiktok_handle), '') is not null then
    v_platforms := v_platforms || 'tiktok'::public.platform;
  end if;

  insert into public.creators (code, city, niches, platforms, follower_range, status)
  values ('XX-00', -- replaced by the set_creator_code trigger
          coalesce(nullif(btrim(p_city), ''), v_app.city),
          v_app.niches, v_platforms, left(v_app.followers, 40), 'active')
  returning id into v_creator;

  insert into public.creator_private (creator_id, legal_name, instagram_handle, tiktok_handle, phone, email)
  values (v_creator, v_app.full_name, v_app.instagram_handle, v_app.tiktok_handle, v_app.phone,
          v_app.email);

  update public.creator_applications
  set creator_id = v_creator, status = 'accepted'
  where id = p_application;
  return v_creator;
end;
$$;
