-- The public media kit must never link a real identity to the anonymized creator code. The free text
-- fields (display_name, headline, contact_line) may not contain the creator's own code or anything
-- shaped like a code (two letters, dash, digits), whoever writes them.

create function private.check_media_kit_text()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_text text := concat_ws(' ', new.display_name, new.headline, new.contact_line);
begin
  select c.code into v_code from public.creators c where c.id = new.creator_id;
  if v_text ~* '(^|[^a-z0-9])[a-z]{2}[[:space:]]*[-–—_.][[:space:]]*[0-9]{2,}([^0-9]|$)'
     or (v_code is not null and position(lower(v_code) in lower(v_text)) > 0)
     or (v_code is not null
         and position(lower(replace(v_code, '-', '')) in lower(regexp_replace(v_text, '[^a-zA-Z0-9]', '', 'g'))) > 0)
  then
    raise exception 'media kit text cannot contain a creator code' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function private.check_media_kit_text() from public;

create trigger check_media_kit_text before insert or update on public.media_kits
  for each row execute function private.check_media_kit_text();
