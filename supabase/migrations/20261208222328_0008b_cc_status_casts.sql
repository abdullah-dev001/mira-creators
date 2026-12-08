-- db lint: explicit casts text → cc_status in the two decision RPCs. Same signatures and logic as
-- 0008, so wrappers and grants are unchanged.

create or replace function private.brand_decide_creator(p_cc uuid, p_decision text)
returns public.cc_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status public.cc_status;
  v_to public.cc_status;
begin
  if private.my_role() is distinct from 'brand' or not private.is_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select cc.status into v_status
  from public.campaign_creators cc
  join public.projects p on p.id = cc.project_id
  where cc.id = p_cc
    and cc.visible_to_brand
    and p.visible_to_brand
    and p.brand_id in (select private.my_brand_ids())
  for update of cc;
  if v_status is null then
    raise exception 'not found or not allowed' using errcode = '42501';
  end if;
  v_to := (case p_decision
    when 'approve' then 'brand_approved'
    when 'pass' then 'brand_passed'
    when 'undo' then 'shortlisted'
  end)::public.cc_status;
  if v_to is null then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  if not private.cc_transition_allowed(v_status, v_to, 'brand') then
    raise exception 'this creator can no longer be changed' using errcode = '42501';
  end if;
  update public.campaign_creators
    set status = v_to,
        brand_decided_by = case when v_to = 'shortlisted' then null else (select auth.uid()) end,
        brand_decided_at = case when v_to = 'shortlisted' then null else now() end
    where id = p_cc;
  return v_to;
end;
$$;

create or replace function private.creator_respond_invite(p_cc uuid, p_decision text)
returns public.cc_status
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_to public.cc_status := (case p_decision when 'accept' then 'accepted'
                                            when 'decline' then 'declined' end)::public.cc_status;
begin
  if private.my_role() is distinct from 'creator' or private.my_creator_id() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_to is null then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  update public.campaign_creators
    set status = v_to, responded_at = now()
    where id = p_cc and creator_id = private.my_creator_id() and status = 'invited';
  if not found then
    raise exception 'not found or not waiting for an answer' using errcode = '42501';
  end if;
  return v_to;
end;
$$;
