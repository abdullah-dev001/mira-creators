-- Fixes from the e2e run (e2e/REPORT.md, 14 Dec 2026). Additive: no table or data is removed.
-- * #5 Approving without text keeps the brand's earlier "Request changes" text in brand_feedback.
-- * #6 A campaign creator becomes "posted" once every deliverable is live (published), whatever
--   step it was on (Mira often sends to the brand without moving it to draft_approved first).
--   The payout comes from the existing payout_on_posted / payout_on_deliverable triggers.
-- * #7 Message attachments: brands and creators still store and get "Document N" / "Image N";
--   the original file name goes to message_file_names (admin only) and only admin gets it back
--   from thread_messages_page().

-- #5 --------------------------------------------------------------------------------------------
create or replace function private.brand_review_deliverable(p_deliverable uuid, p_decision text, p_feedback text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feedback text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  if private.my_role() is distinct from 'brand' or not private.is_active() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_decision not in ('approved_brand', 'changes_requested') then
    raise exception 'invalid decision' using errcode = '22023';
  end if;
  if char_length(v_feedback) > 2000 then
    raise exception 'feedback too long' using errcode = '22023';
  end if;
  if p_decision = 'changes_requested' and v_feedback is null then
    raise exception 'feedback required' using errcode = '22023';
  end if;
  update public.deliverables d
    set status = case when p_decision = 'changes_requested' then 'in_review' else p_decision end,
        -- Only the brand writes this column: an approve without text keeps its earlier words.
        brand_feedback = coalesce(v_feedback, d.brand_feedback), reviewed_at = now(),
        reviewed_by = (select auth.uid())
    from public.projects p
    where d.id = p_deliverable
      and p.id = d.project_id
      and p.visible_to_brand
      and p.brand_id in (select private.my_brand_ids())
      and d.status = 'sent_to_brand';
  if not found then
    raise exception 'not found or not waiting for review' using errcode = '42501';
  end if;
  return p_decision;
end;
$$;

-- #6 --------------------------------------------------------------------------------------------
-- Same as 0009, plus "<working step> > posted" for creator and admin (only reached through
-- cc_posted_when_live below: no client can write campaign_creators.status).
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
      'changes_requested>draft_submitted', 'draft_approved>posted',
      'contracted>posted', 'drafting>posted', 'draft_submitted>posted',
      'changes_requested>posted'])
    when 'admin' then p_from::text || '>' || p_to::text = any (array[
      'suggested>shortlisted', 'shortlisted>suggested',
      'brand_approved>invited',
      'accepted>contracted', 'contracted>drafting', 'contracted>draft_submitted',
      'drafting>draft_submitted', 'changes_requested>draft_submitted',
      'draft_submitted>changes_requested', 'draft_submitted>draft_approved',
      'draft_approved>posted', 'posted>reported', 'reported>paid',
      'contracted>posted', 'drafting>posted', 'draft_submitted>posted',
      'changes_requested>posted'])
      or (p_to = 'dropped' and p_from not in ('posted', 'reported', 'paid', 'dropped'))
    else false
  end;
$$;

create function private.cc_posted_when_live()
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
    update public.campaign_creators set status = 'posted'
      where id = new.campaign_creator_id
        and status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                       'draft_approved');
  end if;
  return null;
end;
$$;
revoke all on function private.cc_posted_when_live() from public, anon, authenticated;

create trigger cc_posted_when_live after update of status on public.deliverables
  for each row when (new.status = 'published' and old.status is distinct from 'published')
  execute function private.cc_posted_when_live();

-- Backfill: campaign creators whose deliverables are all live but who were left on a working step.
update public.campaign_creators cc set status = 'posted'
where cc.status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                    'draft_approved')
  and exists (select 1 from public.deliverables d
              where d.campaign_creator_id = cc.id and d.status = 'published')
  and not exists (select 1 from public.deliverables d
                  where d.campaign_creator_id = cc.id and d.status not in ('published', 'cancelled'));

-- #7 --------------------------------------------------------------------------------------------
-- Deferred: the message trigger writes the names before the message row exists.
create table public.message_file_names (
  message_id uuid primary key
    references public.messages (id) on delete cascade deferrable initially deferred,
  -- One entry per attachment, in the same order as messages.attachments.
  names jsonb not null check (jsonb_typeof(names) = 'array')
);

alter table public.message_file_names enable row level security;
revoke all on table public.message_file_names from anon, authenticated;
grant select on table public.message_file_names to authenticated;
grant all on table public.message_file_names to service_role;
create policy message_file_names_select on public.message_file_names for select to authenticated
  using ((select private.is_admin()));

create or replace function private.prepare_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_admin boolean := private.is_admin();
  v_masked text;
  v_item jsonb;
  v_meta jsonb;
  v_path text;
  v_ext text;
  v_mime text;
  v_name text;
  v_out jsonb := '[]'::jsonb;
  v_names jsonb := '[]'::jsonb;
  v_n int := 0;
begin
  if v_uid is null or not private.can_access_thread(new.thread_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  new.sender_id := v_uid;
  new.created_at := clock_timestamp();
  new.was_masked := false;
  new.body := coalesce(new.body, '');

  if char_length(new.body) > 4000 then
    raise exception 'MESSAGE_TOO_LONG' using errcode = 'P0001',
      hint = 'Messages can be up to 4000 characters.';
  end if;

  -- One sender at a time, so parallel requests cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended('message-rate:' || v_uid::text, 0));
  if (select count(*) from public.messages m
      where m.sender_id = v_uid and m.created_at > clock_timestamp() - interval '1 minute') >= 20 then
    raise exception 'MESSAGE_RATE_LIMIT' using errcode = 'P0001',
      hint = 'At most 20 messages a minute.';
  end if;

  if jsonb_typeof(coalesce(new.attachments, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(new.attachments, '[]'::jsonb)) > 5 then
    raise exception 'too many attachments' using errcode = '22023';
  end if;
  for v_item in select value from jsonb_array_elements(coalesce(new.attachments, '[]'::jsonb)) loop
    v_n := v_n + 1;
    v_path := v_item ->> 'path';
    if v_path is null or v_path !~ ('^' || new.thread_id::text
         || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$') then
      raise exception 'attachment path does not match the thread' using errcode = '22023';
    end if;
    select o.metadata into v_meta from storage.objects o
      where o.bucket_id = 'message-files' and o.name = v_path and o.owner_id = v_uid::text;
    if v_meta is null then
      raise exception 'attachment not uploaded' using errcode = '22023';
    end if;
    v_mime := v_meta ->> 'mimetype';
    v_ext := substring(v_path from '\.([a-z]+)$');
    if (v_ext, v_mime) not in (('jpg', 'image/jpeg'), ('png', 'image/png'),
                               ('webp', 'image/webp'), ('pdf', 'application/pdf'))
       or (v_meta ->> 'size')::bigint > 10485760 then
      raise exception 'file type not allowed' using errcode = '22023';
    end if;
    v_name := nullif(left(regexp_replace(coalesce(v_item ->> 'name', ''), '[^A-Za-z0-9 ._()-]', '',
                                         'g'), 120), '');
    v_names := v_names || to_jsonb(v_name);
    v_out := v_out || jsonb_build_object(
      'path', v_path,
      'mime', v_mime,
      'size', (v_meta ->> 'size')::bigint,
      -- File names can carry contact details: brands and creators get plain names. The original
      -- is kept for admin in message_file_names.
      'name', case when v_admin then coalesce(v_name, 'File ' || v_n)
                when v_mime = 'application/pdf' then 'Document ' || v_n
                else 'Image ' || v_n end);
  end loop;
  new.attachments := v_out;

  if btrim(new.body) = '' and v_n = 0 then
    raise exception 'empty message' using errcode = '23514';
  end if;

  if not v_admin and v_n > 0 then
    insert into public.message_file_names (message_id, names) values (new.id, v_names);
  end if;

  if not v_admin then
    v_masked := private.mask_contact_text(new.body);
    if v_masked is distinct from new.body then
      insert into public.message_originals (message_id, original_body) values (new.id, new.body);
      new.body := v_masked;
      new.was_masked := true;
    end if;
  end if;
  return new;
end;
$$;

-- Same as 0011; admin gets the original attachment names.
create or replace function private.thread_messages_page(
  p_thread uuid,
  p_cursor jsonb,
  p_after jsonb,
  p_limit int
)
returns table (
  id uuid,
  body text,
  attachments jsonb,
  was_masked boolean,
  created_at timestamptz,
  is_me boolean,
  from_mira boolean,
  sender_label text,
  original_body text
)
language sql
stable
security definer
set search_path = ''
as $$
  with page as (
    -- Older (or latest) page: walk the index backwards.
    (select m.id from public.messages m
     where p_after is null
       and m.thread_id = p_thread
       and (p_cursor is null
            or (m.created_at, m.id) < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
     order by m.created_at desc, m.id desc
     limit least(greatest(coalesce(p_limit, 30), 1), 100))
    union all
    -- Newer than the client's last message (polling): walk it forwards.
    (select m.id from public.messages m
     where p_after is not null
       and m.thread_id = p_thread
       and (m.created_at, m.id) > ((p_after->>'at')::timestamptz, (p_after->>'id')::uuid)
     order by m.created_at, m.id
     limit least(greatest(coalesce(p_limit, 30), 1), 100))
  )
  select m.id, m.body,
         case
           when fn.names is not null and private.is_admin() then (
             select coalesce(jsonb_agg(
                      a.value || jsonb_build_object(
                        'name', coalesce(fn.names ->> (a.ord - 1)::int, a.value ->> 'name'))
                      order by a.ord), '[]'::jsonb)
             from jsonb_array_elements(m.attachments) with ordinality as a(value, ord))
           else m.attachments
         end,
         m.was_masked, m.created_at,
         m.sender_id = (select auth.uid()),
         coalesce(sp.role = 'admin', false),
         case
           when m.sender_id = (select auth.uid()) then 'You'
           when sp.role = 'admin' and not private.is_admin() then 'Mira team'
           else coalesce(nullif(sp.full_name, ''), case when sp.role = 'admin' then 'Mira team'
                                                       else 'Member' end)
         end,
         case when private.is_admin() then o.original_body end
  from page
  join public.messages m on m.id = page.id
  left join public.profiles sp on sp.id = m.sender_id
  left join public.message_originals o on o.message_id = m.id
  left join public.message_file_names fn on fn.message_id = m.id
  where private.can_access_thread(p_thread)
  order by m.created_at, m.id;
$$;
