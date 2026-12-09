-- Fixes from the product guide's "Possible issues" (docs/guide/flows.md). Additive only: DEV holds
-- real data. Numbers in comments are the issue numbers there.

-- #10 Suspension cuts access at once ----------------------------------------------------------------
-- RLS helpers (is_admin, my_brand_ids, my_creator_id, is_thread_party …) already require
-- status = 'active'. These policies used auth.uid() directly; a suspended user with a live session
-- could still read their notifications and thread reads, edit their profile or upload an avatar.

create function private.is_suspended()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'suspended'
  );
$$;
revoke all on function private.is_suspended() from public, anon;
grant execute on function private.is_suspended() to authenticated;

drop policy notifications_select on public.notifications;
drop policy notifications_update on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active()))
  with check (user_id = (select auth.uid()) and (select private.is_active()));

drop policy thread_reads_select on public.thread_reads;
create policy thread_reads_select on public.thread_reads for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active()));

-- A suspended user still reads their own profile row (the app shows "Account suspended" from it)
-- but cannot change it. Pending users may still save their theme.
drop policy profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using ((id = (select auth.uid()) and not (select private.is_suspended())) or (select private.is_admin()))
  with check ((id = (select auth.uid()) and not (select private.is_suspended())) or (select private.is_admin()));

drop policy avatars_insert on storage.objects;
drop policy avatars_update on storage.objects;
drop policy avatars_delete on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (select private.is_active())
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (select private.is_active())
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (select private.is_active())
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (select private.is_active())
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- #6 Approvals badge = creators to decide + drafts to review. Nothing at all unless active.
create or replace function private.my_badges()
returns table (approvals int, invites int, unread_messages int, unread_notifications int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when private.my_role() = 'brand'
         then (coalesce((select sum(s.pending) from private.brand_shortlist_projects() s), 0)
               + coalesce((select sum(r.to_review) from private.brand_review_counts() r), 0))::int
         else 0 end,
    case when private.my_role() = 'creator'
         then coalesce((select t.invited from private.my_campaign_totals() t), 0)
         else 0 end,
    coalesce((select u.unread_messages from private.my_unread_counts() u), 0),
    (select count(*)::int from public.notifications n
     where n.user_id = (select auth.uid()) and n.read_at is null)
  where private.is_active();
$$;

-- Admin: suspend / reactivate a login. Suspending also ends every session (refresh tokens), so
-- the person is logged out when the current access token expires; RLS refuses them right away.
create function private.admin_set_account_status(p_user uuid, p_status public.account_status)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_old public.account_status;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'you cannot change your own account' using errcode = '42501';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  select status into v_old from public.profiles where id = p_user for update;
  if not found then
    raise exception 'account not found' using errcode = 'P0002';
  end if;
  -- Pending signups are activated with admin_approve_account (it links the brand / creator).
  if p_status = 'active' and v_old <> 'suspended' then
    raise exception 'only a suspended account can be reactivated' using errcode = '22023';
  end if;
  update public.profiles set status = p_status where id = p_user;
  if p_status = 'suspended' then
    delete from auth.sessions where user_id = p_user;
  end if;
end;
$$;

-- Admin: take a person off a brand. With no brand left their login is suspended too.
create function private.admin_remove_brand_member(p_brand uuid, p_user uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.brand_members where brand_id = p_brand and user_id = p_user;
  if not found then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.brand_members where user_id = p_user) then
    update public.profiles set status = 'suspended' where id = p_user and role = 'brand';
    delete from auth.sessions where user_id = p_user;
  end if;
end;
$$;

-- #4 Payouts never depend on "Draft approved" -------------------------------------------------------
-- One pending payout per campaign creator, created by whichever comes first: a deliverable reaches
-- approved_brand / published, or the campaign creator becomes posted. Any earlier payout for the
-- same campaign creator (even a cancelled one) stops a second automatic one.
create function private.ensure_campaign_payout(p_cc uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.payouts (creator_id, campaign_creator_id, project_id, amount, due_date)
  select cc.creator_id, cc.id, cc.project_id, cc.creator_fee, current_date + 7
  from public.campaign_creators cc
  where cc.id = p_cc and cc.creator_fee > 0
    and cc.status not in ('dropped', 'declined', 'brand_passed')
    and not exists (select 1 from public.payouts po where po.campaign_creator_id = cc.id)
  on conflict (campaign_creator_id) where status <> 'cancelled' and campaign_creator_id is not null
  do nothing;
$$;
revoke all on function private.ensure_campaign_payout(uuid) from public, anon, authenticated;

create or replace function private.payout_on_posted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'posted' and old.status is distinct from 'posted' then
    perform private.ensure_campaign_payout(new.id);
  end if;
  return null;
end;
$$;

create function private.payout_on_deliverable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.campaign_creator_id is not null then
    perform private.ensure_campaign_payout(new.campaign_creator_id);
  end if;
  return null;
end;
$$;

create trigger payout_on_deliverable after update of status on public.deliverables
  for each row when (new.status in ('approved_brand', 'published')
                     and old.status is distinct from new.status)
  execute function private.payout_on_deliverable();

-- Backfill: campaign creators that already reached that point without a payout.
select private.ensure_campaign_payout(cc.id)
from public.campaign_creators cc
where cc.status in ('posted', 'reported', 'paid')
   or exists (select 1 from public.deliverables d
              where d.campaign_creator_id = cc.id and d.status in ('approved_brand', 'published'));

-- #20 "Published" needs the live post link -----------------------------------------------------------
create function private.require_post_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.published_url is null then
    raise exception 'add the post link before marking it published' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger require_post_link before update of status on public.deliverables
  for each row when (new.status = 'published' and old.status is distinct from 'published')
  execute function private.require_post_link();

-- #26 Every creator has a private row ----------------------------------------------------------------
-- Created with the creator; a later insert for the same creator (accept application, approve
-- signup) fills in the empty fields instead of failing.
create function private.create_creator_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.creator_private (creator_id) values (new.id) on conflict do nothing;
  return null;
end;
$$;

create trigger create_creator_private after insert on public.creators
  for each row execute function private.create_creator_private();

create function private.merge_creator_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.creator_private c set
    legal_name = coalesce(new.legal_name, c.legal_name),
    instagram_handle = coalesce(new.instagram_handle, c.instagram_handle),
    tiktok_handle = coalesce(new.tiktok_handle, c.tiktok_handle),
    youtube_url = coalesce(new.youtube_url, c.youtube_url),
    followers_exact = coalesce(new.followers_exact, c.followers_exact),
    phone = coalesce(new.phone, c.phone),
    email = coalesce(new.email, c.email),
    payout_method = coalesce(new.payout_method, c.payout_method),
    payout_account = coalesce(new.payout_account, c.payout_account),
    cnic_last4 = coalesce(new.cnic_last4, c.cnic_last4),
    rate_card = coalesce(new.rate_card, c.rate_card)
  where c.creator_id = new.creator_id;
  if found then
    return null;
  end if;
  return new;
end;
$$;

create trigger merge_creator_private before insert on public.creator_private
  for each row execute function private.merge_creator_private();

insert into public.creator_private (creator_id)
select c.id from public.creators c
where not exists (select 1 from public.creator_private p where p.creator_id = c.id);

-- #5 A brand's "Request changes" goes back to Mira ---------------------------------------------------
-- The deliverable returns to in_review with the brand's words in brand_feedback. Mira then asks the
-- creator for changes with her own feedback (that notifies the creator).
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
        brand_feedback = v_feedback, reviewed_at = now(),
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

create or replace function private.on_content_reviewed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_by_brand boolean := private.my_role() is not distinct from 'brand';
  v_approved boolean := new.status = 'approved_brand';
  v_project text;
  v_brand text;
  v_creator uuid;
begin
  -- in_review from sent_to_brand is only an event when the brand asked for changes.
  if new.status = 'in_review' and not v_by_brand then
    return null;
  end if;
  select p.title, b.name into v_project, v_brand
  from public.projects p join public.brands b on b.id = p.brand_id where p.id = new.project_id;
  select cc.creator_id into v_creator
  from public.campaign_creators cc where cc.id = new.campaign_creator_id;

  if v_approved or not v_by_brand then
    perform private.notify(private.creator_user_ids(v_creator), 'content_reviewed',
      case when v_approved then 'Your content was approved' else 'Changes requested' end,
      new.title || ' · ' || v_project,
      format('/app/creator/tasks/%s', new.campaign_creator_id));
  end if;
  if v_by_brand then
    perform private.notify(private.active_admin_ids(), 'brand_review',
      format('%s %s %s', v_brand,
             case when v_approved then 'approved' else 'asked for changes on' end, new.title),
      v_project, format('/app/admin/projects/%s?tab=deliverables', new.project_id));
  end if;
  perform private.log_activity('deliverable', new.id, new.project_id,
    case when v_approved then 'content_approved'
         when v_by_brand then 'changes_requested'
         else 'changes_requested_internal' end,
    jsonb_build_object('title', new.title));
  return null;
end;
$$;

create trigger notify_brand_changes after update of status on public.deliverables
  for each row when (new.status = 'in_review' and old.status = 'sent_to_brand')
  execute function private.on_content_reviewed();

-- #13 Website niches → creator niche keys ------------------------------------------------------------
create function private.niche_keys(p_niches text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct k order by k), '{}')
  from unnest(coalesce(p_niches, '{}')) as n,
  lateral unnest(case lower(btrim(n))
    when 'lawn & pret' then array['lawn', 'pret']
    when 'formal & bridal' then array['formal']
    when 'modest fashion' then array['modest']
    when 'other' then array[]::text[]
    else array[lower(btrim(n))] end) as k;
$$;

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
          private.niche_keys(v_app.niches), v_platforms, left(v_app.followers, 40), 'active')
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

-- Existing creators with website labels. Only rows that change are touched.
update public.creators c set niches = private.niche_keys(c.niches)
where c.niches is distinct from private.niche_keys(c.niches)
  and exists (select 1 from unnest(c.niches) n where n <> lower(btrim(n)) or n in ('other'));

-- #21 New projects start hidden from the brand ------------------------------------------------------
alter table public.projects alter column visible_to_brand set default false;

-- #24 Admin adds a lead by hand ---------------------------------------------------------------------
grant insert (source, service_key, name, company, email, phone, city, budget_range, message,
              next_follow_up, notes, status, brand_id)
  on table public.leads to authenticated;
create policy leads_insert on public.leads for insert to authenticated
  with check ((select private.is_admin()) and source in ('manual', 'whatsapp'));

-- #19 Creator names in text a brand will see --------------------------------------------------------
-- Returns the creator names / handles (of that project's creators) found in the texts, so the admin
-- can confirm before saving. A warning, not a block: common first names give false alarms.
create function private.admin_identity_hits(p_project uuid, p_texts text[])
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_text text := lower(array_to_string(coalesce(p_texts, '{}'), ' '));
  v_hits text[];
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_project is null or btrim(v_text) = '' then
    return '{}';
  end if;
  with terms as (
    select lower(btrim(t)) as term
    from public.campaign_creators cc
    join public.creator_private cp on cp.creator_id = cc.creator_id,
    lateral unnest(
      array[cp.legal_name, ltrim(cp.instagram_handle, '@'), ltrim(cp.tiktok_handle, '@')]
      || regexp_split_to_array(coalesce(cp.legal_name, ''), '\s+')
    ) as t
    where cc.project_id = p_project and t is not null and char_length(btrim(t)) >= 3
  )
  select coalesce(array_agg(distinct term order by term), '{}') into v_hits
  from terms
  where v_text ~ ('(^|[^[:alnum:]_])'
                  || regexp_replace(term, '([.*+?^${}()|\[\]\\])', '\\\1', 'g')
                  || '($|[^[:alnum:]_])');
  return v_hits;
end;
$$;

-- #2 Campaigns with late deliverables (same rule as admin Today), at most 100.
create function private.admin_overdue_project_ids()
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Karachi')::date;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select distinct d.project_id from public.deliverables d
    where d.due_date < v_today and d.status not in ('approved_brand', 'published', 'cancelled')
    limit 100;
end;
$$;

revoke all on function private.admin_set_account_status(uuid, public.account_status),
  private.admin_remove_brand_member(uuid, uuid), private.admin_identity_hits(uuid, text[]),
  private.admin_overdue_project_ids() from public, anon;
grant execute on function private.admin_set_account_status(uuid, public.account_status),
  private.admin_remove_brand_member(uuid, uuid), private.admin_identity_hits(uuid, text[]),
  private.admin_overdue_project_ids() to authenticated;

create function public.admin_set_account_status(p_user uuid, p_status public.account_status)
returns void language sql volatile security invoker set search_path = ''
as $$ select private.admin_set_account_status(p_user, p_status); $$;
create function public.admin_remove_brand_member(p_brand uuid, p_user uuid)
returns void language sql volatile security invoker set search_path = ''
as $$ select private.admin_remove_brand_member(p_brand, p_user); $$;
create function public.admin_identity_hits(p_project uuid, p_texts text[])
returns text[] language sql stable security invoker set search_path = ''
as $$ select private.admin_identity_hits(p_project, p_texts); $$;
create function public.admin_overdue_project_ids()
returns setof uuid language sql stable security invoker set search_path = ''
as $$ select * from private.admin_overdue_project_ids(); $$;

revoke all on function public.admin_set_account_status(uuid, public.account_status),
  public.admin_remove_brand_member(uuid, uuid), public.admin_identity_hits(uuid, text[]),
  public.admin_overdue_project_ids() from public, anon;
grant execute on function public.admin_set_account_status(uuid, public.account_status),
  public.admin_remove_brand_member(uuid, uuid), public.admin_identity_hits(uuid, text[]),
  public.admin_overdue_project_ids() to authenticated;
