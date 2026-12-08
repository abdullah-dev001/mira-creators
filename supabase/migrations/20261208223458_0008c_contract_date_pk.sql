-- The signing date is checked against today in Pakistan, not UTC (it was refused between
-- 00:00 and 05:00 PKT). Same signature, so the wrapper and grants are unchanged.

create or replace function private.admin_mark_contracted(p_cc uuid, p_signed_on date)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cc public.campaign_creators;
  v_code text;
  v_part text;
  v_match text[];
  v_qty int;
  v_word text;
  v_kind text;
  v_label text;
  n int := 0;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_signed_on is null or p_signed_on > (now() at time zone 'Asia/Karachi')::date then
    raise exception 'signing date required (not in the future)' using errcode = '22023';
  end if;
  select * into v_cc from public.campaign_creators where id = p_cc for update;
  if v_cc.id is null then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if v_cc.status <> 'accepted' then
    raise exception 'status change not allowed' using errcode = '42501';
  end if;
  update public.campaign_creators
    set status = 'contracted', contracted_at = p_signed_on::timestamptz
    where id = p_cc;

  select c.code into v_code from public.creators c where c.id = v_cc.creator_id;
  if not exists (select 1 from public.deliverables d where d.campaign_creator_id = p_cc) then
    foreach v_part in array regexp_split_to_array(
      lower(coalesce(nullif(btrim(v_cc.deliverables_summary), ''), '1 reel')),
      '\s*(\+|,|&|\sand\s)\s*')
    loop
      v_match := regexp_match(v_part, '^\s*([0-9]{1,2})?\s*(.*)$');
      v_qty := least(greatest(coalesce(v_match[1]::int, 1), 1), 20);
      v_word := btrim(coalesce(v_match[2], ''));
      continue when v_word = '';
      v_kind := case
        when v_word ~ '^reels?\M' then 'reel'
        when v_word ~ '^stor(y|ies)\M' then 'story_set'
        when v_word ~ '^(posts?|statics?)\M' then 'post'
        when v_word ~ '^carousels?\M' then 'carousel'
        when v_word ~ '^(ugc|videos?|tiktoks?)\M' then 'ugc_video'
        else 'other'
      end;
      if v_kind in ('story_set', 'other') then
        v_label := case when v_kind = 'story_set'
                        then v_qty || case when v_qty = 1 then ' story' else ' stories' end
                        else initcap(left(btrim(v_part), 60)) end;
        insert into public.deliverables (project_id, campaign_creator_id, kind, title, due_date)
        values (v_cc.project_id, p_cc, v_kind, v_code || ' · ' || v_label, v_cc.post_by);
        n := n + 1;
      else
        v_label := case v_kind when 'reel' then 'Reel' when 'post' then 'Post'
                               when 'carousel' then 'Carousel' else 'Video' end;
        for i in 1..v_qty loop
          insert into public.deliverables (project_id, campaign_creator_id, kind, title, due_date)
          values (v_cc.project_id, p_cc, v_kind,
                  v_code || ' · ' || v_label || case when v_qty > 1 then ' ' || i else '' end,
                  v_cc.post_by);
          n := n + 1;
        end loop;
      end if;
    end loop;
  end if;
  perform private.advance_project_stage(v_cc.project_id, 'contracting');
  return n;
end;
$$;
