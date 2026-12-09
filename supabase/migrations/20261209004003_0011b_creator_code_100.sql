-- Fix: next_creator_code used lpad(n, 2), which truncates "100" to "10", so the 100th creator of a
-- city collided with an existing code. Numbers keep at least two digits and are never cut.

create or replace function private.next_creator_code(p_city text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  prefix text := case lower(btrim(coalesce(p_city, '')))
    when 'lahore' then 'LH'
    when 'karachi' then 'KR'
    when 'islamabad' then 'IS'
    when 'rawalpindi' then 'RW'
    when 'faisalabad' then 'FS'
    else 'XX'
  end;
  next_no int;
begin
  -- One code per prefix at a time, so two inserts never pick the same number.
  perform pg_advisory_xact_lock(hashtext('creator_code:' || prefix));
  select coalesce(max(split_part(code, '-', 2)::int), 0) + 1 into next_no
  from public.creators
  where code like prefix || '-%';
  return prefix || '-' || case when next_no < 10 then '0' || next_no::text else next_no::text end;
end;
$$;
revoke all on function private.next_creator_code(text) from public;
