-- 0019b: the guard's live-flag check was NULL when the flag was never set, so the whole condition
-- was NULL and no wrong move raised. Same guard with the flag coalesced to ''.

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
              and coalesce(current_setting('mira.cc_all_live', true), '') = new.id::text) then
    raise exception 'status change not allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;
