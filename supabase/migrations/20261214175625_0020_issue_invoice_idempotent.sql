-- 0020 — admin_issue_invoice is idempotent: a second call (double-click, retry) on an issued
-- invoice returns its number without taking a new one. Void invoices are still refused.
-- Same body as 0014 otherwise; grants are kept by "create or replace". Additive only.

create or replace function private.admin_issue_invoice(p_invoice uuid, p_issue_date date, p_due_date date)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invoices;
  v_date date := coalesce(p_issue_date, current_date);
  v_year int := extract(year from coalesce(p_issue_date, current_date))::int;
  v_n int;
  v_number text;
  v_prefix text;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v from public.invoices where id = p_invoice for update;
  -- The row lock above makes a concurrent second call wait, then land here.
  if found and v.status in ('sent', 'partially_paid', 'paid') then
    return v.number;
  end if;
  if not found or v.status <> 'draft' then
    raise exception 'only drafts can be issued' using errcode = 'P0001';
  end if;
  if v.total <= 0 or not exists (select 1 from public.invoice_items where invoice_id = p_invoice) then
    raise exception 'add lines first' using errcode = 'P0001';
  end if;
  if p_due_date is not null and p_due_date < v_date then
    raise exception 'due date is before the issue date' using errcode = 'P0001';
  end if;
  insert into private.invoice_counters as c (year, last_number) values (v_year, 1)
  on conflict (year) do update set last_number = c.last_number + 1
  returning last_number into v_n;
  v_prefix := coalesce((select s.value #>> '{}' from public.app_settings s where s.key = 'invoice_prefix'),
                       'MIRA');
  v_number := upper(v_prefix) || '-' || v_year || '-' || lpad(v_n::text, 4, '0');
  perform set_config('mira.issue', '1', true);
  update public.invoices
     set status = 'sent', number = v_number, issue_date = v_date,
         due_date = coalesce(p_due_date, v_date + 7), sent_at = now(),
         issued_by = (select auth.uid()),
         billing_snapshot = (select s.value from public.app_settings s where s.key = 'bank_details')
   where id = p_invoice;
  perform set_config('mira.issue', '', true);
  return v_number;
end;
$$;
