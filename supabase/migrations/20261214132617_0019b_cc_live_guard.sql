-- 0019 widened cc_transition_allowed so "<working step> > posted" was allowed for creator and admin.
-- That also let admin_set_cc_status skip the draft by hand (0008 forbids it). Restore the 0009
-- list and let only cc_posted_when_live (all deliverables live) make that move: it flags the
-- transaction, and the guard accepts the move to posted only under that flag.

create or replace function private.cc_transition_allowed(
  p_from public.cc_status,
  p_to public.cc_status,
  p_role text
)
returns boolean
language sql
immutable
security definer
set search_path = ''
as $$
  select case p_role
    when 'brand' then p_from::text || '>' || p_to::text = any (array[
      'shortlisted>brand_approved', 'shortlisted>brand_passed',
      'brand_approved>shortlisted', 'brand_passed>shortlisted'])
    when 'creator' then p_from::text || '>' || p_to::text = any (array[
      'invited>accepted', 'invited>declined',
      'contracted>draft_submitted', 'drafting>draft_submitted',
      'changes_requested>draft_submitted', 'draft_approved>posted'])
    when 'admin' then p_from::text || '>' || p_to::text = any (array[
      'suggested>shortlisted', 'shortlisted>suggested',
      'brand_approved>invited',
      'accepted>contracted', 'contracted>drafting', 'contracted>draft_submitted',
      'drafting>draft_submitted', 'changes_requested>draft_submitted',
      'draft_submitted>changes_requested', 'draft_submitted>draft_approved',
      'draft_approved>posted', 'posted>reported', 'reported>paid'])
      or (p_to = 'dropped' and p_from not in ('posted', 'reported', 'paid', 'dropped'))
    else false
  end;
$$;

create or replace function private.cc_posted_when_live()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.campaign_creator_id is not null and not exists (
    select 1 from public.deliverables d
    where d.campaign_creator_id = new.campaign_creator_id
      and d.status not in ('published', 'cancelled')
  ) then
    perform set_config('mira.cc_all_live', new.campaign_creator_id::text, true);
    update public.campaign_creators set status = 'posted'
      where id = new.campaign_creator_id
        and status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                       'draft_approved');
    perform set_config('mira.cc_all_live', '', true);
  end if;
  return null;
end;
$$;
revoke all on function private.cc_posted_when_live() from public, anon, authenticated;

-- Same as 0008, plus: the move to posted for the row cc_posted_when_live flagged.
create or replace function private.guard_campaign_creator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := private.cc_actor_role();
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from public.projects p
                   where p.id = new.project_id and p.service_key in ('influencer', 'ugc')) then
      raise exception 'creators can only be added to influencer or UGC projects'
        using errcode = '22023';
    end if;
    if not exists (select 1 from public.creators c
                   where c.id = new.creator_id and c.status = 'active') then
      raise exception 'creator is not active' using errcode = '22023';
    end if;
    -- Every row starts hidden and suggested; nothing else can be set on insert.
    new.status := 'suggested';
    new.visible_to_brand := false;
    new.brand_decided_by := null;
    new.brand_decided_at := null;
    new.invited_at := null;
    new.responded_at := null;
    new.contracted_at := null;
    return new;
  end if;

  if new.project_id is distinct from old.project_id or new.creator_id is distinct from old.creator_id
  then
    raise exception 'project and creator cannot change' using errcode = '42501';
  end if;
  if new.status is distinct from old.status
     and not private.cc_transition_allowed(old.status,
           new.status, case v_role when 'system' then 'admin' else v_role end)
     and not (new.status = 'posted'
              and old.status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                                 'draft_approved')
              and current_setting('mira.cc_all_live', true) = new.id::text) then
    raise exception 'status change not allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;
