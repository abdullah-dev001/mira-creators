-- Brands never see original file names (they see "Preview v1" / "Final v1"): brand_deliverables()
-- no longer returns file_name. Same signature, so the public wrapper and grants are unchanged.

create or replace function private.brand_deliverables(p_project uuid)
returns table (
  id uuid,
  project_id uuid,
  project_title text,
  project_slug text,
  kind text,
  title text,
  platform public.platform,
  scheduled_for timestamptz,
  caption text,
  due_date date,
  status text,
  current_version int,
  published_url text,
  published_at timestamptz,
  brand_feedback text,
  reviewed_at timestamptz,
  updated_at timestamptz,
  files jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.project_id, p.title, p.slug, d.kind, d.title, d.platform, d.scheduled_for,
         d.caption, d.due_date, d.status, d.current_version, d.published_url, d.published_at,
         d.brand_feedback, d.reviewed_at, d.updated_at,
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'id', f.id, 'version', f.version, 'kind', f.kind, 'storage_path', f.storage_path,
             'external_url', f.external_url, 'mime', f.mime,
             'created_at', f.created_at) order by f.version desc, f.created_at desc)
           from public.deliverable_files f
           where f.deliverable_id = d.id and f.kind in ('preview_watermarked', 'final')
         ), '[]'::jsonb)
  from public.deliverables d
  join public.projects p on p.id = d.project_id
  where (p_project is null or d.project_id = p_project)
    and p.visible_to_brand
    and p.brand_id in (select private.my_brand_ids())
    and d.status in ('sent_to_brand', 'approved_brand', 'published')
  order by coalesce(d.scheduled_for, d.updated_at) desc
  limit 500;
$$;
