-- Messages and reads take the wall-clock time, not the transaction start: two messages in one
-- transaction (or a read right after a send) must still be ordered for unread counts.
-- The rate-limit window uses the same clock.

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
  v_out jsonb := '[]'::jsonb;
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
    v_out := v_out || jsonb_build_object(
      'path', v_path,
      'mime', v_mime,
      'size', (v_meta ->> 'size')::bigint,
      -- File names can carry contact details: brands and creators get plain names.
      'name', case when v_admin
                then left(regexp_replace(coalesce(v_item ->> 'name', ''), '[^A-Za-z0-9 ._()-]', '',
                                         'g'), 120)
                when v_mime = 'application/pdf' then 'Document ' || v_n
                else 'Image ' || v_n end);
  end loop;
  new.attachments := v_out;

  if btrim(new.body) = '' and v_n = 0 then
    raise exception 'empty message' using errcode = '23514';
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

create or replace function private.mark_thread_read(p_thread uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.can_access_thread(p_thread) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.thread_reads (thread_id, user_id, last_read_at)
    values (p_thread, (select auth.uid()), clock_timestamp())
    on conflict (thread_id, user_id) do update set last_read_at = excluded.last_read_at;
end;
$$;
