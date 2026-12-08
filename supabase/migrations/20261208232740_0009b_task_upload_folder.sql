-- my_tasks() also returns the storage folder for the next draft ({project_id}/{deliverable_id}),
-- only while the deliverable is waiting for a draft. The return type changes, so drop + recreate.

drop function public.my_tasks(uuid);
drop function private.my_tasks(uuid);

create function private.my_tasks(p_cc uuid)
returns table (
  id uuid,
  cc_id uuid,
  project_title text,
  brand_name text,
  kind text,
  title text,
  platform public.platform,
  due_date date,
  scheduled_for timestamptz,
  caption text,
  status text,
  current_version int,
  creator_feedback text,
  published_url text,
  published_at timestamptz,
  can_upload boolean,
  can_post boolean,
  upload_folder text,
  files jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, cc.id, p.title, b.name, d.kind, d.title, d.platform, d.due_date, d.scheduled_for,
         d.caption, d.status, d.current_version, d.creator_feedback, d.published_url,
         d.published_at, private.creator_can_draft(d.id),
         d.status in ('approved_brand', 'published'),
         case when private.creator_can_draft(d.id) then d.project_id || '/' || d.id end,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', f.id, 'version', f.version, 'storage_path', f.storage_path,
             'external_url', f.external_url, 'mime', f.mime, 'note', f.note,
             'created_at', f.created_at) order by f.version desc, f.created_at desc)
           from public.deliverable_files f
           where f.deliverable_id = d.id and f.kind = 'draft'
         ), '[]'::jsonb)
  from public.deliverables d
  join public.campaign_creators cc on cc.id = d.campaign_creator_id
  join public.projects p on p.id = d.project_id
  join public.brands b on b.id = p.brand_id
  where (p_cc is null or cc.id = p_cc)
    and private.my_deliverable_cc(d.id) = cc.id
    and d.status <> 'cancelled'
  order by d.due_date nulls last, d.created_at;
$$;

revoke all on function private.my_tasks(uuid) from public;
grant execute on function private.my_tasks(uuid) to authenticated;

create function public.my_tasks(p_cc uuid default null)
returns table (
  id uuid,
  cc_id uuid,
  project_title text,
  brand_name text,
  kind text,
  title text,
  platform public.platform,
  due_date date,
  scheduled_for timestamptz,
  caption text,
  status text,
  current_version int,
  creator_feedback text,
  published_url text,
  published_at timestamptz,
  can_upload boolean,
  can_post boolean,
  upload_folder text,
  files jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_tasks(p_cc); $$;

revoke all on function public.my_tasks(uuid) from public, anon;
grant execute on function public.my_tasks(uuid) to authenticated;
