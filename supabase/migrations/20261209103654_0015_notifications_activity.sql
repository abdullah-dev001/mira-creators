-- 0015_notifications_activity — in-app notifications + project activity (schema.md
-- "0012_notifications_activity", P13). Additive only.
--   * Notifications are written only by the trigger functions below (security definer). Clients
--     have no insert/delete grant; each user reads their own rows and may change only read_at.
--   * Text never crosses sides: brands see creator CODES and "Mira team", never names, handles or
--     user ids; creators see the brand name + project title (as in my_campaigns), never brand staff
--     or the Mira fee. Admins see everything.
--   * activity_log is admin-only as a table. Brands read their projects' allow-listed actions via
--     project_activity_page(), with whitelisted meta keys and no actor ids.
--   * The actor never gets a notification about their own action.

-- Tables ------------------------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type ~ '^[a-z_]{2,40}$'),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 500),
  link text check (char_length(link) <= 300
                   and link ~ '^/app/(admin|brand|creator)(/[A-Za-z0-9/_?=&.-]*)?$'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_unread_idx
  on public.notifications (user_id, read_at, created_at desc);
create index notifications_user_list_idx on public.notifications (user_id, created_at desc, id desc);

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  entity_type text not null check (entity_type in ('project', 'campaign_creator', 'deliverable',
    'report', 'invoice', 'payout')),
  entity_id uuid not null,
  project_id uuid references public.projects (id) on delete cascade,
  action text not null check (action ~ '^[a-z_]{2,40}$'),
  meta jsonb not null default '{}'::jsonb
    check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) <= 2000),
  created_at timestamptz not null default now()
);

create index activity_log_project_idx on public.activity_log (project_id, created_at desc, id desc);
create index activity_log_actor_idx on public.activity_log (actor_id);

alter table public.notifications enable row level security;
alter table public.activity_log enable row level security;

revoke all on table public.notifications, public.activity_log from public, anon, authenticated;
grant select on table public.notifications, public.activity_log to authenticated;
grant update (read_at) on table public.notifications to authenticated;
grant all on table public.notifications, public.activity_log to service_role;

create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy activity_log_select on public.activity_log for select to authenticated
  using ((select private.is_admin()));

-- Recipients --------------------------------------------------------------------------------------

create function private.active_admin_ids()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(p.id), '{}')
  from public.profiles p where p.role = 'admin' and p.status = 'active';
$$;

create function private.brand_user_ids(p_brand uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(bm.user_id), '{}')
  from public.brand_members bm
  join public.profiles p on p.id = bm.user_id
  where bm.brand_id = p_brand and p.role = 'brand' and p.status = 'active';
$$;

-- Brand members of a project, only while the project is visible to the brand.
create function private.project_brand_user_ids(p_project uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select private.brand_user_ids(pr.brand_id)
                   from public.projects pr where pr.id = p_project and pr.visible_to_brand), '{}');
$$;

create function private.creator_user_ids(p_creator uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(c.user_id), '{}')
  from public.creators c
  join public.profiles p on p.id = c.user_id
  where c.id = p_creator and p.role = 'creator' and p.status = 'active';
$$;

-- Writers -----------------------------------------------------------------------------------------

-- p_merge: an unread notification of the same type + link is refreshed instead of adding another
-- (new messages, "N creators need your approval").
create function private.notify(
  p_users uuid[], p_type text, p_title text, p_body text, p_link text, p_merge boolean default false
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_users uuid[];
  v_title text := left(btrim(p_title), 200);
  v_body text := left(nullif(btrim(coalesce(p_body, '')), ''), 500);
begin
  select array_agg(distinct u) into v_users
  from unnest(p_users) as u
  where u is not null and u is distinct from (select auth.uid());
  if v_users is null then
    return;
  end if;

  if p_merge then
    with refreshed as (
      update public.notifications n
        set title = v_title, body = v_body, created_at = now()
        where n.user_id = any (v_users) and n.type = p_type
          and n.link is not distinct from p_link and n.read_at is null
        returning n.user_id
    )
    select array_agg(u) into v_users
    from unnest(v_users) as u
    where u not in (select r.user_id from refreshed r);
    if v_users is null then
      return;
    end if;
  end if;

  insert into public.notifications (user_id, type, title, body, link)
  select u, p_type, v_title, v_body, p_link from unnest(v_users) as u;
end;
$$;

create function private.log_activity(
  p_entity_type text, p_entity_id uuid, p_project uuid, p_action text, p_meta jsonb,
  p_actor uuid default null
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.activity_log (actor_id, entity_type, entity_id, project_id, action, meta)
  values (coalesce(p_actor, (select auth.uid())), p_entity_type, p_entity_id, p_project, p_action,
          jsonb_strip_nulls(coalesce(p_meta, '{}'::jsonb)));
$$;

-- Actions a brand member may see in their project's timeline.
create function private.brand_activity_actions()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['stage_changed', 'creator_approved', 'creator_passed', 'content_sent',
               'content_approved', 'changes_requested', 'report_published', 'invoice_issued'];
$$;

-- Events: campaign creators -----------------------------------------------------------------------

-- Shortlist made visible (statement level, so 3 creators make one notification).
create function private.on_shortlist_shared()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_pending int;
begin
  for r in
    select n.project_id, count(*)::int as added
    from new_rows n join old_rows o on o.id = n.id
    where n.visible_to_brand and n.status = 'shortlisted'
      and not (o.visible_to_brand and o.status = 'shortlisted')
    group by n.project_id
  loop
    select count(*)::int into v_pending from public.campaign_creators c
      where c.project_id = r.project_id and c.visible_to_brand and c.status = 'shortlisted';
    perform private.notify(
      private.project_brand_user_ids(r.project_id), 'shortlist',
      case when v_pending = 1 then '1 creator needs your approval'
           else v_pending || ' creators need your approval' end,
      (select p.title from public.projects p where p.id = r.project_id),
      format('/app/brand/approvals?tab=creators&project=%s', r.project_id), true);
    perform private.log_activity('project', r.project_id, r.project_id, 'shortlist_shared',
      jsonb_build_object('count', r.added));
  end loop;
  return null;
end;
$$;

create function private.on_brand_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_project text;
  v_brand text;
  v_approved boolean := new.status = 'brand_approved';
begin
  select c.code, p.title, b.name into v_code, v_project, v_brand
  from public.creators c, public.projects p join public.brands b on b.id = p.brand_id
  where c.id = new.creator_id and p.id = new.project_id;
  perform private.notify(private.active_admin_ids(), 'brand_decision',
    format('%s %s %s', v_brand, case when v_approved then 'approved' else 'passed on' end, v_code),
    v_project, format('/app/admin/projects/%s?tab=creators', new.project_id));
  perform private.log_activity('campaign_creator', new.id, new.project_id,
    case when v_approved then 'creator_approved' else 'creator_passed' end,
    jsonb_build_object('code', v_code));
  return null;
end;
$$;

create function private.on_creator_invited()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_project text;
  v_brand text;
begin
  select c.code, p.title, b.name into v_code, v_project, v_brand
  from public.creators c, public.projects p join public.brands b on b.id = p.brand_id
  where c.id = new.creator_id and p.id = new.project_id;
  perform private.notify(private.creator_user_ids(new.creator_id), 'invite',
    'New campaign invite', v_brand || ' · ' || v_project, '/app/creator/invites');
  perform private.log_activity('campaign_creator', new.id, new.project_id, 'creator_invited',
    jsonb_build_object('code', v_code));
  return null;
end;
$$;

create function private.on_invite_answered()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_project text;
  v_accepted boolean := new.status = 'accepted';
begin
  select c.code, p.title into v_code, v_project
  from public.creators c, public.projects p
  where c.id = new.creator_id and p.id = new.project_id;
  perform private.notify(private.active_admin_ids(), 'invite_answer',
    format('%s %s the invite', v_code, case when v_accepted then 'accepted' else 'declined' end),
    v_project, format('/app/admin/projects/%s?tab=creators', new.project_id));
  perform private.log_activity('campaign_creator', new.id, new.project_id,
    case when v_accepted then 'invite_accepted' else 'invite_declined' end,
    jsonb_build_object('code', v_code));
  return null;
end;
$$;

-- Events: deliverables ----------------------------------------------------------------------------

create function private.on_draft_submitted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.active_admin_ids(), 'draft_submitted',
    'Draft submitted: ' || new.title,
    (select p.title from public.projects p where p.id = new.project_id),
    format('/app/admin/projects/%s?tab=deliverables', new.project_id));
  perform private.log_activity('deliverable', new.id, new.project_id, 'draft_submitted',
    jsonb_build_object('title', new.title));
  return null;
end;
$$;

create function private.on_content_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.project_brand_user_ids(new.project_id), 'content_review',
    'Content ready for your review',
    (select p.title from public.projects p where p.id = new.project_id),
    format('/app/brand/approvals?tab=drafts&project=%s', new.project_id), true);
  perform private.log_activity('deliverable', new.id, new.project_id, 'content_sent',
    jsonb_build_object('title', new.title));
  return null;
end;
$$;

-- Approved by the brand → creator + admins. Changes asked by the brand → admins (Mira relays the
-- feedback). Changes asked by Mira → creator.
create function private.on_content_reviewed()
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

-- Events: reports, money --------------------------------------------------------------------------

create function private.on_report_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.project_brand_user_ids(new.project_id), 'report',
    'New report: ' || new.title,
    (select p.title from public.projects p where p.id = new.project_id),
    format('/app/brand/reports/%s', new.id));
  perform private.log_activity('report', new.id, new.project_id, 'report_published',
    jsonb_build_object('title', new.title));
  return null;
end;
$$;

create function private.on_invoice_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.brand_user_ids(new.brand_id), 'invoice',
    'New invoice ' || new.number,
    (select p.title from public.projects p where p.id = new.project_id),
    format('/app/brand/invoices/%s', new.id));
  perform private.log_activity('invoice', new.id, new.project_id, 'invoice_issued',
    jsonb_build_object('number', new.number));
  return null;
end;
$$;

create function private.on_payout_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.creator_user_ids(new.creator_id), 'payout',
    'Payment sent',
    coalesce((select p.title from public.projects p where p.id = new.project_id), 'Your payout'),
    '/app/creator/payments');
  perform private.log_activity('payout', new.id, new.project_id, 'payout_paid', '{}'::jsonb);
  return null;
end;
$$;

-- Events: messages, leads, applications, stages ---------------------------------------------------

create function private.on_message_sent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.threads;
  v_role public.app_role;
  v_project text;
begin
  if new.sender_id is null then
    return null;
  end if;
  select * into t from public.threads where id = new.thread_id;
  select p.role into v_role from public.profiles p where p.id = new.sender_id;
  select p.title into v_project from public.projects p where p.id = t.project_id;

  if v_role = 'admin' then
    if t.kind = 'brand_admin' then
      perform private.notify(private.brand_user_ids(t.brand_id), 'message',
        'New message from Mira team', v_project,
        format('/app/brand/messages/%s', t.id), true);
    else
      perform private.notify(private.creator_user_ids(t.creator_id), 'message',
        'New message from Mira team', v_project,
        format('/app/creator/messages/%s', t.id), true);
    end if;
  else
    perform private.notify(private.active_admin_ids(), 'message',
      'New message from ' || coalesce(
        (select b.name from public.brands b where b.id = t.brand_id),
        (select 'creator ' || c.code from public.creators c where c.id = t.creator_id),
        'a user'),
      v_project, format('/app/admin/inbox/%s', t.id), true);
  end if;
  return null;
end;
$$;

create function private.on_lead_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.active_admin_ids(), 'lead',
    'New lead: ' || coalesce(nullif(btrim(new.company), ''), new.name),
    concat_ws(' · ', new.service_key::text, new.city), '/app/admin/brands?tab=leads');
  return null;
end;
$$;

create function private.on_application_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(private.active_admin_ids(), 'application',
    'New creator application: ' || new.full_name, new.city,
    '/app/admin/creators?tab=applications');
  return null;
end;
$$;

create function private.on_stage_logged()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.log_activity('project', new.project_id, new.project_id,
    case when new.from_stage is null then 'project_created' else 'stage_changed' end,
    jsonb_build_object('from', new.from_stage, 'to', new.to_stage), new.changed_by);
  return null;
end;
$$;

revoke all on function private.active_admin_ids(), private.brand_user_ids(uuid),
  private.project_brand_user_ids(uuid), private.creator_user_ids(uuid),
  private.notify(uuid[], text, text, text, text, boolean),
  private.log_activity(text, uuid, uuid, text, jsonb, uuid), private.brand_activity_actions(),
  private.on_shortlist_shared(), private.on_brand_decision(), private.on_creator_invited(),
  private.on_invite_answered(), private.on_draft_submitted(), private.on_content_sent(),
  private.on_content_reviewed(), private.on_report_published(), private.on_invoice_sent(),
  private.on_payout_paid(), private.on_message_sent(), private.on_lead_created(),
  private.on_application_created(), private.on_stage_logged()
from public, anon, authenticated;

-- Triggers ----------------------------------------------------------------------------------------

create trigger notify_shortlist_shared after update on public.campaign_creators
  referencing old table as old_rows new table as new_rows
  for each statement execute function private.on_shortlist_shared();
create trigger notify_brand_decision after update of status on public.campaign_creators
  for each row when (old.status = 'shortlisted' and new.status in ('brand_approved', 'brand_passed'))
  execute function private.on_brand_decision();
create trigger notify_creator_invited after update of status on public.campaign_creators
  for each row when (new.status = 'invited' and old.status is distinct from 'invited')
  execute function private.on_creator_invited();
create trigger notify_invite_answered after update of status on public.campaign_creators
  for each row when (old.status = 'invited' and new.status in ('accepted', 'declined'))
  execute function private.on_invite_answered();

create trigger notify_draft_submitted after update of status on public.deliverables
  for each row when (new.status = 'submitted' and old.status is distinct from 'submitted')
  execute function private.on_draft_submitted();
create trigger notify_content_sent after update of status on public.deliverables
  for each row when (new.status = 'sent_to_brand' and old.status is distinct from 'sent_to_brand')
  execute function private.on_content_sent();
create trigger notify_content_reviewed after update of status on public.deliverables
  for each row when (new.status in ('approved_brand', 'changes_requested')
                     and old.status is distinct from new.status)
  execute function private.on_content_reviewed();

create trigger notify_report_published after update of status on public.reports
  for each row when (new.status = 'published' and old.status is distinct from 'published')
  execute function private.on_report_published();
create trigger notify_invoice_sent after update of status on public.invoices
  for each row when (old.status = 'draft' and new.status = 'sent')
  execute function private.on_invoice_sent();
create trigger notify_payout_paid after update of status on public.payouts
  for each row when (new.status = 'paid' and old.status is distinct from 'paid')
  execute function private.on_payout_paid();

create trigger notify_message_sent after insert on public.messages
  for each row execute function private.on_message_sent();
create trigger notify_lead_created after insert on public.leads
  for each row execute function private.on_lead_created();
create trigger notify_application_created after insert on public.creator_applications
  for each row execute function private.on_application_created();
create trigger log_stage_activity after insert on public.project_stage_history
  for each row execute function private.on_stage_logged();

-- Reads -------------------------------------------------------------------------------------------

-- Timeline of one project, newest first (keyset on created_at, id). Admin: every action with the
-- actor's name. Brand member: allow-listed actions only, whitelisted meta keys, actor shown as
-- "Mira team" or a name from their own brand; never ids. Everyone else: nothing.
create function private.project_activity_page(p_project uuid, p_cursor jsonb, p_limit int)
returns table (id uuid, action text, meta jsonb, actor_label text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.action,
         case when private.is_admin() then a.meta
              else jsonb_strip_nulls(jsonb_build_object(
                'from', a.meta->'from', 'to', a.meta->'to', 'code', a.meta->'code',
                'title', a.meta->'title', 'number', a.meta->'number')) end,
         case when pr.role = 'admin' then
                case when private.is_admin() then coalesce(pr.full_name, 'Mira team')
                     else 'Mira team' end
              when private.is_admin() then pr.full_name
              when pr.role = 'brand' and exists (
                select 1 from public.brand_members bm
                where bm.user_id = a.actor_id and bm.brand_id = p.brand_id) then pr.full_name
         end,
         a.created_at
  from public.activity_log a
  join public.projects p on p.id = a.project_id
  left join public.profiles pr on pr.id = a.actor_id
  where a.project_id = p_project
    and (private.is_admin()
         or (private.my_role() = 'brand' and private.is_active()
             and p.visible_to_brand and p.brand_id in (select private.my_brand_ids())
             and a.action = any (private.brand_activity_actions())))
    and (p_cursor is null
         or (a.created_at, a.id) < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
  order by a.created_at desc, a.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- Every nav count in one call (badges poll this every 60 s).
create function private.my_badges()
returns table (approvals int, invites int, unread_messages int, unread_notifications int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when private.my_role() = 'brand'
         then coalesce((select sum(s.pending) from private.brand_shortlist_projects() s), 0)::int
         else 0 end,
    case when private.my_role() = 'creator'
         then coalesce((select t.invited from private.my_campaign_totals() t), 0)
         else 0 end,
    coalesce((select u.unread_messages from private.my_unread_counts() u), 0),
    (select count(*)::int from public.notifications n
     where n.user_id = (select auth.uid()) and n.read_at is null);
$$;

-- Admin Home "Today": what is overdue or due (Pakistan date).
create function private.admin_today()
returns table (overdue_deliverables int, overdue_invoices int, follow_ups_due int, payouts_due int)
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
  return query select
    (select count(*)::int from public.deliverables d
     where d.due_date < v_today
       and d.status not in ('approved_brand', 'published', 'cancelled')),
    (select count(*)::int from public.invoices i
     where i.status in ('sent', 'partially_paid') and i.due_date < v_today),
    (select count(*)::int from public.leads l
     where l.next_follow_up <= v_today and l.status not in ('won', 'lost')),
    (select count(*)::int from public.payouts po
     where po.status in ('pending', 'scheduled') and po.due_date <= v_today);
end;
$$;

revoke all on function private.project_activity_page(uuid, jsonb, int), private.my_badges(),
  private.admin_today() from public, anon;
grant execute on function private.project_activity_page(uuid, jsonb, int), private.my_badges(),
  private.admin_today() to authenticated;

-- Public wrappers (security invoker; the private functions do the checks) -------------------------

create function public.project_activity_page(
  p_project uuid, p_cursor jsonb default null, p_limit int default 30
)
returns table (id uuid, action text, meta jsonb, actor_label text, created_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from private.project_activity_page(p_project, p_cursor, p_limit); $$;

create function public.my_badges()
returns table (approvals int, invites int, unread_messages int, unread_notifications int)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_badges(); $$;

create function public.admin_today()
returns table (overdue_deliverables int, overdue_invoices int, follow_ups_due int, payouts_due int)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_today(); $$;

revoke all on function public.project_activity_page(uuid, jsonb, int), public.my_badges(),
  public.admin_today() from public, anon;
grant execute on function public.project_activity_page(uuid, jsonb, int), public.my_badges(),
  public.admin_today() to authenticated;
