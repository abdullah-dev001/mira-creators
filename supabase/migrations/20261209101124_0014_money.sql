-- 0014_money — invoices, payments, creator payouts (schema.md "0011_money", P12).
--   * Money is numeric(14,2) (fixed scale). Line amounts, Mira fee and totals are computed here;
--     values sent by the client for them are ignored.
--   * Mira fee (D-04): 20% of creator fees, minimum PKR 20,000 (project rate, else app_settings),
--     its own line. Admin may override only with a reason. Creator-fee lines name the creator CODE.
--   * Numbers MIRA-2026-0001: per-year counter row locked in the issuing transaction (gap-free).
--     Issued invoices are locked; changes = void (reason) + new invoice (replaces_invoice_id).
--   * Payments and payouts are never deleted: void/cancel with a reason, excluded from totals.
--     Every insert/update/delete on money tables is written to money_events (who/when/old/new).
--   * Brands: own issued invoices + their payments, via brand_* RPCs only. Creators: own payouts
--     via my_* RPCs only. Neither sees payouts/invoices of the other side, Mira fee internals,
--     override reasons, internal notes or the log.
-- Additive only.

create type public.invoice_status as enum ('draft', 'sent', 'partially_paid', 'paid', 'void');
create type public.payout_status as enum ('pending', 'scheduled', 'paid', 'failed', 'cancelled');

-- Invoice prefix per D-04 examples ("MIRA-2026-0001"); only replaces the untouched seed value.
update public.app_settings set value = '"MIRA"'::jsonb
  where key = 'invoice_prefix' and value = '"MC"'::jsonb;
insert into public.app_settings (key, value) values
  ('bank_details', '{"bank_name": "", "account_title": "", "account_number": "", "iban": ""}'::jsonb)
on conflict (key) do nothing;

-- Tables ------------------------------------------------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text unique check (number ~ '^[A-Z]{2,8}-[0-9]{4}-[0-9]{4,}$'),
  brand_id uuid not null references public.brands (id) on delete restrict,
  project_id uuid references public.projects (id) on delete restrict,
  status public.invoice_status not null default 'draft',
  issue_date date,
  due_date date,
  creator_fees_total numeric(14, 2) not null default 0,
  agency_fee numeric(14, 2) not null default 0,
  other_total numeric(14, 2) not null default 0,
  discount numeric(14, 2) not null default 0 check (discount >= 0),
  total numeric(14, 2) not null default 0 check (total >= 0),
  amount_paid numeric(14, 2) not null default 0 check (amount_paid >= 0),
  agency_fee_pct numeric(5, 2) not null default 20 check (agency_fee_pct between 0 and 100),
  agency_fee_min numeric(14, 2) not null default 20000 check (agency_fee_min >= 0),
  agency_fee_override numeric(14, 2) check (agency_fee_override >= 0),
  agency_fee_override_reason text check (char_length(agency_fee_override_reason) <= 500),
  notes text check (char_length(notes) <= 2000),
  internal_notes text check (char_length(internal_notes) <= 4000),
  billing_snapshot jsonb check (billing_snapshot is null or pg_column_size(billing_snapshot) <= 4096),
  pdf_path text check (pdf_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'),
  sent_at timestamptz,
  issued_by uuid references public.profiles (id) on delete set null,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null,
  void_reason text check (char_length(void_reason) <= 500),
  replaces_invoice_id uuid references public.invoices (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (agency_fee_override is null
         or char_length(btrim(coalesce(agency_fee_override_reason, ''))) >= 3),
  check (status <> 'void' or char_length(btrim(coalesce(void_reason, ''))) >= 3),
  check (status in ('draft', 'void') or (number is not null and issue_date is not null)),
  check (due_date is null or issue_date is null or due_date >= issue_date)
);

create index invoices_list_idx on public.invoices (created_at desc, id desc);
create index invoices_status_list_idx on public.invoices (status, created_at desc, id desc);
create index invoices_brand_list_idx on public.invoices (brand_id, created_at desc, id desc);
create index invoices_project_idx on public.invoices (project_id, created_at desc);
create index invoices_brand_sent_idx on public.invoices (brand_id, sent_at desc, id desc)
  where status <> 'draft';
create index invoices_issued_by_idx on public.invoices (issued_by);
create index invoices_voided_by_idx on public.invoices (voided_by);
create index invoices_replaces_idx on public.invoices (replaces_invoice_id);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  kind text not null check (kind in ('creator_fee', 'agency_fee', 'service', 'expense', 'other')),
  campaign_creator_id uuid references public.campaign_creators (id) on delete restrict,
  description text not null check (char_length(btrim(description)) between 1 and 200),
  qty numeric(10, 2) not null default 1 check (qty > 0),
  unit_price numeric(14, 2) not null check (unit_price >= 0),
  amount numeric(14, 2) generated always as (round(qty * unit_price, 2)) stored,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create index invoice_items_invoice_idx on public.invoice_items (invoice_id, sort, created_at);
create index invoice_items_cc_idx on public.invoice_items (campaign_creator_id);
create unique index invoice_items_one_agency_fee on public.invoice_items (invoice_id)
  where kind = 'agency_fee';

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  method text not null check (method in ('bank', 'jazzcash', 'easypaisa', 'payoneer', 'cash', 'other')),
  reference text check (char_length(reference) <= 120),
  received_at date not null default current_date,
  proof_path text check (proof_path ~ '^payments/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|pdf)$'),
  note text check (char_length(note) <= 1000),
  recorded_by uuid references public.profiles (id) on delete set null,
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null,
  void_reason text check (char_length(void_reason) <= 500),
  created_at timestamptz not null default now(),
  check (voided_at is null or char_length(btrim(coalesce(void_reason, ''))) >= 3)
);

create index payments_invoice_idx on public.payments (invoice_id, received_at, created_at);
create index payments_recorded_by_idx on public.payments (recorded_by);
create index payments_voided_by_idx on public.payments (voided_by);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators (id) on delete restrict,
  campaign_creator_id uuid references public.campaign_creators (id) on delete restrict,
  project_id uuid references public.projects (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0),
  status public.payout_status not null default 'pending',
  method text check (method in ('jazzcash', 'easypaisa', 'bank', 'payoneer', 'cash', 'other')),
  reference text check (char_length(reference) <= 120),
  due_date date,
  paid_at timestamptz,
  paid_by uuid references public.profiles (id) on delete set null,
  proof_path text check (proof_path ~ '^payouts/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|pdf)$'),
  note text check (char_length(note) <= 1000),
  void_reason text check (char_length(void_reason) <= 500),
  voided_at timestamptz,
  voided_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'paid' or (paid_at is not null and method is not null)),
  check (status <> 'cancelled' or char_length(btrim(coalesce(void_reason, ''))) >= 3)
);

create index payouts_due_idx on public.payouts (due_date nulls last, id);
create index payouts_status_due_idx on public.payouts (status, due_date nulls last, id);
create index payouts_creator_idx on public.payouts (creator_id, created_at desc, id desc);
create index payouts_project_idx on public.payouts (project_id);
create unique index payouts_one_active_per_cc on public.payouts (campaign_creator_id)
  where status <> 'cancelled' and campaign_creator_id is not null;
create index payouts_paid_by_idx on public.payouts (paid_by);
create index payouts_voided_by_idx on public.payouts (voided_by);

create table public.money_events (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  actor_id uuid,
  old_row jsonb,
  new_row jsonb,
  created_at timestamptz not null default now()
);

create index money_events_row_idx on public.money_events (row_id, id);

-- Gap-free invoice counter (one row per year, locked by the issuing transaction).
create table private.invoice_counters (
  year int primary key,
  last_number int not null check (last_number >= 0)
);
alter table private.invoice_counters enable row level security;
revoke all on table private.invoice_counters from public, anon, authenticated;

create trigger set_updated_at before update on public.invoices
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.payouts
  for each row execute function private.set_updated_at();

-- Helpers -----------------------------------------------------------------------------------------

-- D-04: pct of creator fees, never below the minimum; 0 with no creator fees. Whole rupees.
create function private.calc_agency_fee(p_fees numeric, p_pct numeric, p_min numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when coalesce(p_fees, 0) <= 0 then 0::numeric
              else greatest(round(p_fees * p_pct / 100), p_min) end;
$$;

create function private.setting_num(p_key text, p_default numeric)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (s.value #>> '{}')::numeric from public.app_settings s where s.key = p_key),
                  p_default);
$$;

create function private.flag(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$ select coalesce(current_setting('mira.' || p_name, true), '') = '1'; $$;

-- Recomputes lines → totals of a draft invoice and keeps the single Mira fee line in step.
create function private.recalc_invoice(p_invoice uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invoices;
  v_fees numeric;
  v_other numeric;
  v_fee numeric;
begin
  select * into v from public.invoices where id = p_invoice;
  if not found or v.status <> 'draft' then
    return;
  end if;
  perform set_config('mira.recalc', '1', true);
  select coalesce(sum(amount) filter (where kind = 'creator_fee'), 0),
         coalesce(sum(amount) filter (where kind in ('service', 'expense', 'other')), 0)
    into v_fees, v_other
  from public.invoice_items where invoice_id = p_invoice;
  v_fee := coalesce(v.agency_fee_override, private.calc_agency_fee(v_fees, v.agency_fee_pct, v.agency_fee_min));
  if v_fee > 0 then
    insert into public.invoice_items (invoice_id, kind, description, qty, unit_price, sort)
    values (p_invoice, 'agency_fee',
            case when v.agency_fee_override is not null then 'Mira management fee'
                 else 'Mira management fee (' || trim_scale(v.agency_fee_pct)::text
                      || '% of creator fees, min PKR ' || trim(to_char(v.agency_fee_min, 'FM99,99,99,990')) || ')'
            end,
            1, v_fee, 900)
    on conflict (invoice_id) where kind = 'agency_fee'
    do update set unit_price = excluded.unit_price, description = excluded.description, qty = 1;
  else
    delete from public.invoice_items where invoice_id = p_invoice and kind = 'agency_fee';
  end if;
  if v.discount > v_fees + v_fee + v_other then
    perform set_config('mira.recalc', '', true);
    raise exception 'discount is larger than the invoice' using errcode = 'P0001';
  end if;
  update public.invoices
     set creator_fees_total = v_fees, agency_fee = v_fee, other_total = v_other,
         total = v_fees + v_fee + v_other - v.discount
   where id = p_invoice;
  perform set_config('mira.recalc', '', true);
end;
$$;

-- Guards ------------------------------------------------------------------------------------------

create function private.guard_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pct numeric;
  v_min numeric;
begin
  if tg_op = 'INSERT' then
    -- Fresh drafts only; computed and issue-time columns start empty.
    new.status := 'draft';
    new.number := null; new.issue_date := null; new.sent_at := null; new.issued_by := null;
    new.creator_fees_total := 0; new.agency_fee := 0; new.other_total := 0; new.total := 0;
    new.amount_paid := 0; new.pdf_path := null; new.billing_snapshot := null;
    new.voided_at := null; new.voided_by := null; new.void_reason := null;
    if new.project_id is not null then
      select p.agency_fee_pct, p.agency_fee_min into v_pct, v_min
      from public.projects p where p.id = new.project_id and p.brand_id = new.brand_id;
      if not found then
        raise exception 'project is not this brand''s' using errcode = 'P0001';
      end if;
    end if;
    new.agency_fee_pct := coalesce(v_pct, private.setting_num('agency_fee_pct', 20));
    new.agency_fee_min := coalesce(v_min, private.setting_num('agency_fee_min', 20000));
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'issued invoices are never deleted; void instead' using errcode = 'P0001';
    end if;
    return old;
  end if;

  -- UPDATE ---------------------------------------------------------------------------------------
  if new.brand_id <> old.brand_id or new.project_id is distinct from old.project_id then
    raise exception 'brand/project cannot change' using errcode = 'P0001';
  end if;
  -- Computed columns only from recalc / payments; never from the client.
  if not private.flag('recalc') then
    new.creator_fees_total := old.creator_fees_total; new.agency_fee := old.agency_fee;
    new.other_total := old.other_total; new.total := old.total;
  end if;
  if not private.flag('payment') then
    new.amount_paid := old.amount_paid;
  end if;

  if old.status = 'void' then
    raise exception 'invoice is void' using errcode = 'P0001';
  end if;

  if old.status = 'draft' then
    if new.status not in ('draft', 'void') and not private.flag('issue') then
      raise exception 'issue with admin_issue_invoice()' using errcode = 'P0001';
    end if;
    if not private.flag('issue') then
      new.number := old.number; new.issue_date := old.issue_date; new.sent_at := old.sent_at;
      new.issued_by := old.issued_by; new.billing_snapshot := old.billing_snapshot;
      new.pdf_path := old.pdf_path;
    end if;
  else
    -- Issued: locked. Allowed: payment status/amount (trigger), PDF once, void, internal notes.
    if (new.number, new.issue_date, new.due_date, new.discount, new.agency_fee_pct,
        new.agency_fee_min, new.agency_fee_override, new.agency_fee_override_reason, new.notes,
        new.billing_snapshot, new.sent_at, new.issued_by, new.replaces_invoice_id)
       is distinct from
       (old.number, old.issue_date, old.due_date, old.discount, old.agency_fee_pct,
        old.agency_fee_min, old.agency_fee_override, old.agency_fee_override_reason, old.notes,
        old.billing_snapshot, old.sent_at, old.issued_by, old.replaces_invoice_id)
       or (new.pdf_path is distinct from old.pdf_path and old.pdf_path is not null) then
      raise exception 'invoice is issued; void it and create a new one' using errcode = 'P0001';
    end if;
    if new.status <> old.status and new.status <> 'void' and not private.flag('payment') then
      raise exception 'status follows payments' using errcode = 'P0001';
    end if;
  end if;

  if new.status = 'void' and old.status <> 'void' then
    if old.amount_paid > 0 then
      raise exception 'void the payments first' using errcode = 'P0001';
    end if;
    new.voided_at := now();
    new.voided_by := (select auth.uid());
  elsif new.status <> 'void' then
    new.voided_at := old.voided_at; new.voided_by := old.voided_by; new.void_reason := old.void_reason;
  end if;
  return new;
end;
$$;

create trigger guard_invoice before insert or update or delete on public.invoices
  for each row execute function private.guard_invoice();

-- Draft discount / fee settings changed → recompute.
create function private.after_invoice_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.flag('recalc') and new.status = 'draft'
     and (new.discount, new.agency_fee_pct, new.agency_fee_min, new.agency_fee_override)
         is distinct from (old.discount, old.agency_fee_pct, old.agency_fee_min, old.agency_fee_override) then
    perform private.recalc_invoice(new.id);
  end if;
  return null;
end;
$$;

create trigger after_invoice_change after update on public.invoices
  for each row execute function private.after_invoice_change();

create function private.guard_invoice_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid := case when tg_op = 'DELETE' then old.invoice_id else new.invoice_id end;
  v public.invoices;
  v_code text;
begin
  select * into v from public.invoices where id = v_invoice;
  if not found then
    -- The invoice itself is being deleted (draft): its lines go with it.
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if v.status <> 'draft' then
    raise exception 'invoice is issued; void it and create a new one' using errcode = 'P0001';
  end if;
  if tg_op = 'DELETE' then
    if old.kind = 'agency_fee' and not private.flag('recalc') then
      raise exception 'the Mira fee line is computed' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and new.invoice_id <> old.invoice_id then
    raise exception 'invoice cannot change' using errcode = 'P0001';
  end if;
  if (new.kind = 'agency_fee' or (tg_op = 'UPDATE' and old.kind = 'agency_fee'))
     and not private.flag('recalc') then
    raise exception 'the Mira fee line is computed (use the override with a reason)'
      using errcode = 'P0001';
  end if;
  if new.kind <> 'creator_fee' then
    new.campaign_creator_id := null;
  elsif new.campaign_creator_id is not null then
    -- The brand only ever sees the creator CODE on its invoice.
    select c.code into v_code
    from public.campaign_creators cc
    join public.creators c on c.id = cc.creator_id
    join public.projects p on p.id = cc.project_id
    where cc.id = new.campaign_creator_id
      and p.brand_id = v.brand_id
      and (v.project_id is null or cc.project_id = v.project_id);
    if v_code is null then
      raise exception 'creator is not on this brand''s project' using errcode = 'P0001';
    end if;
    new.description := 'Creator fee — ' || v_code;
    new.qty := 1;
  end if;
  return new;
end;
$$;

create trigger guard_invoice_item before insert or update or delete on public.invoice_items
  for each row execute function private.guard_invoice_item();

create function private.after_invoice_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.flag('recalc') then
    perform private.recalc_invoice(case when tg_op = 'DELETE' then old.invoice_id else new.invoice_id end);
  end if;
  return null;
end;
$$;

create trigger after_invoice_item after insert or update or delete on public.invoice_items
  for each row execute function private.after_invoice_item();

-- Payments: only on issued, non-void invoices; never more than the balance; only void afterwards.
create function private.guard_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invoices;
begin
  if tg_op = 'DELETE' then
    raise exception 'payments are never deleted; void with a reason' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    select * into v from public.invoices where id = new.invoice_id for update;
    if v.status not in ('sent', 'partially_paid') then
      raise exception 'payments go on issued, unpaid invoices' using errcode = 'P0001';
    end if;
    if new.amount > v.total - v.amount_paid then
      raise exception 'payment is more than the balance' using errcode = 'P0001';
    end if;
    new.recorded_by := (select auth.uid());
    new.voided_at := null; new.voided_by := null; new.void_reason := null;
    return new;
  end if;
  -- UPDATE: amount/date/method locked; proof/reference/note may be added; void once.
  if (new.invoice_id, new.amount, new.method, new.received_at, new.recorded_by, new.created_at)
     is distinct from (old.invoice_id, old.amount, old.method, old.received_at, old.recorded_by, old.created_at) then
    raise exception 'payments are locked; void it and record a new one' using errcode = 'P0001';
  end if;
  if old.voided_at is not null then
    raise exception 'payment is void' using errcode = 'P0001';
  end if;
  if new.voided_at is not null then
    new.voided_at := now();
    new.voided_by := (select auth.uid());
  else
    new.voided_by := null;
    new.void_reason := null;
  end if;
  return new;
end;
$$;

create trigger guard_payment before insert or update or delete on public.payments
  for each row execute function private.guard_payment();

create function private.after_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid numeric;
  v_total numeric;
begin
  select coalesce(sum(amount), 0) into v_paid
  from public.payments where invoice_id = new.invoice_id and voided_at is null;
  select total into v_total from public.invoices where id = new.invoice_id;
  perform set_config('mira.payment', '1', true);
  update public.invoices
     set amount_paid = v_paid,
         status = case when v_paid >= v_total then 'paid'::public.invoice_status
                       when v_paid > 0 then 'partially_paid'::public.invoice_status
                       else 'sent'::public.invoice_status end
   where id = new.invoice_id and status <> 'void';
  perform set_config('mira.payment', '', true);
  return null;
end;
$$;

create trigger after_payment after insert or update on public.payments
  for each row execute function private.after_payment();

-- Payouts: never deleted; paid stamps who/when; cancelled needs a reason; history kept.
create function private.guard_payout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'payouts are never deleted; cancel with a reason' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    if new.campaign_creator_id is not null then
      select cc.creator_id, cc.project_id into new.creator_id, new.project_id
      from public.campaign_creators cc where cc.id = new.campaign_creator_id;
    end if;
    if new.status not in ('pending', 'scheduled') then
      new.status := 'pending';
    end if;
    new.paid_at := null; new.paid_by := null;
    new.voided_at := null; new.voided_by := null; new.void_reason := null;
    return new;
  end if;
  if (new.creator_id, new.campaign_creator_id, new.project_id)
     is distinct from (old.creator_id, old.campaign_creator_id, old.project_id) then
    raise exception 'payout creator/campaign cannot change' using errcode = 'P0001';
  end if;
  if old.status = 'cancelled' then
    raise exception 'payout is cancelled' using errcode = 'P0001';
  end if;
  if old.status = 'paid' then
    -- A paid payout is locked; it can only be cancelled (with a reason) or get a proof/reference.
    if new.status not in ('paid', 'cancelled')
       or (new.amount, new.method, new.paid_at) is distinct from (old.amount, old.method, old.paid_at) then
      raise exception 'payout is paid; cancel it with a reason' using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'paid' and old.status <> 'paid' then
    new.paid_at := coalesce(new.paid_at, now());
    new.paid_by := (select auth.uid());
  elsif new.status <> 'paid' and new.status <> 'cancelled' then
    new.paid_at := null; new.paid_by := null;
  end if;
  if new.status = 'cancelled' then
    new.voided_at := now();
    new.voided_by := (select auth.uid());
  else
    new.void_reason := null;
  end if;
  return new;
end;
$$;

create trigger guard_payout before insert or update or delete on public.payouts
  for each row execute function private.guard_payout();

-- A creator who has posted is owed their agreed fee: create the pending payout once.
create function private.payout_on_posted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'posted' and old.status is distinct from 'posted'
     and new.creator_fee is not null and new.creator_fee > 0
     and not exists (select 1 from public.payouts po
                     where po.campaign_creator_id = new.id and po.status <> 'cancelled') then
    insert into public.payouts (creator_id, campaign_creator_id, project_id, amount, due_date)
    values (new.creator_id, new.id, new.project_id, new.creator_fee, current_date + 7);
  end if;
  return null;
end;
$$;

create trigger payout_on_posted after update of status on public.campaign_creators
  for each row execute function private.payout_on_posted();

-- Audit log for every money table.
create function private.log_money_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.money_events (table_name, row_id, action, actor_id, old_row, new_row)
  values (tg_table_name,
          case when tg_op = 'DELETE' then old.id else new.id end,
          lower(tg_op),
          (select auth.uid()),
          case when tg_op = 'INSERT' then null else to_jsonb(old) end,
          case when tg_op = 'DELETE' then null else to_jsonb(new) end);
  return null;
end;
$$;

create trigger log_money_event after insert or update or delete on public.invoices
  for each row execute function private.log_money_event();
create trigger log_money_event after insert or update or delete on public.invoice_items
  for each row execute function private.log_money_event();
create trigger log_money_event after insert or update or delete on public.payments
  for each row execute function private.log_money_event();
create trigger log_money_event after insert or update or delete on public.payouts
  for each row execute function private.log_money_event();

-- RLS: admin only on the tables (brands/creators use the RPCs below) ------------------------------

alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.payouts enable row level security;
alter table public.money_events enable row level security;

revoke all on table public.invoices, public.invoice_items, public.payments, public.payouts,
  public.money_events from anon, authenticated;
grant select, insert, update, delete on table public.invoices, public.invoice_items to authenticated;
grant select, insert, update on table public.payments, public.payouts to authenticated;
grant select on table public.money_events to authenticated;
grant all on table public.invoices, public.invoice_items, public.payments, public.payouts,
  public.money_events to service_role;

create policy invoices_admin_select on public.invoices for select to authenticated
  using ((select private.is_admin()));
create policy invoices_admin_insert on public.invoices for insert to authenticated
  with check ((select private.is_admin()));
create policy invoices_admin_update on public.invoices for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy invoices_admin_delete on public.invoices for delete to authenticated
  using ((select private.is_admin()) and status = 'draft');

create policy invoice_items_admin_select on public.invoice_items for select to authenticated
  using ((select private.is_admin()));
create policy invoice_items_admin_insert on public.invoice_items for insert to authenticated
  with check ((select private.is_admin()));
create policy invoice_items_admin_update on public.invoice_items for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy invoice_items_admin_delete on public.invoice_items for delete to authenticated
  using ((select private.is_admin()));

create policy payments_admin_select on public.payments for select to authenticated
  using ((select private.is_admin()));
create policy payments_admin_insert on public.payments for insert to authenticated
  with check ((select private.is_admin()));
create policy payments_admin_update on public.payments for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy payouts_admin_select on public.payouts for select to authenticated
  using ((select private.is_admin()));
create policy payouts_admin_insert on public.payouts for insert to authenticated
  with check ((select private.is_admin()));
create policy payouts_admin_update on public.payouts for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy money_events_admin_select on public.money_events for select to authenticated
  using ((select private.is_admin()));

-- Storage -----------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('invoices', 'invoices', false, 10485760, array['application/pdf']),
  ('payment-proofs', 'payment-proofs', false, 10485760, array['image/jpeg', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create function private.can_read_invoice_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1 from public.invoices i
    where i.pdf_path = p_name and i.status <> 'draft'
      and i.brand_id in (select private.my_brand_ids())
  );
$$;

create function private.can_read_proof_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1 from public.payouts po
    where po.proof_path = p_name and po.status = 'paid'
      and po.creator_id = private.my_creator_id()
  );
$$;

revoke all on function private.can_read_invoice_object(text), private.can_read_proof_object(text)
  from public;
grant execute on function private.can_read_invoice_object(text), private.can_read_proof_object(text)
  to authenticated;

create policy invoices_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and (select private.can_read_invoice_object(name)));
create policy invoices_objects_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'invoices' and (select private.is_admin())
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'
  );
create policy payment_proofs_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and (select private.can_read_proof_object(name)));
create policy payment_proofs_objects_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-proofs' and (select private.is_admin())
    and name ~ '^(payments|payouts)/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|pdf)$'
  );
-- No delete policies: stored invoices and proofs are kept.

-- Admin RPCs --------------------------------------------------------------------------------------

-- Issue: next gap-free number for the year (counter row locked until commit), bank details
-- snapshot, invoice locked from here on.
create function private.admin_issue_invoice(p_invoice uuid, p_issue_date date, p_due_date date)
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

-- The stored PDF of an issued invoice, set once (the file must exist under the invoice folder).
create function private.admin_set_invoice_pdf(p_invoice uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if split_part(p_path, '/', 1) <> p_invoice::text
     or not exists (select 1 from storage.objects o where o.bucket_id = 'invoices' and o.name = p_path) then
    raise exception 'upload the PDF first' using errcode = 'P0001';
  end if;
  update public.invoices set pdf_path = p_path
   where id = p_invoice and status <> 'draft' and pdf_path is null;
  if not found then
    raise exception 'invoice already has its PDF' using errcode = 'P0001';
  end if;
end;
$$;

-- One creator-fee line per creator who counts for money (contracted onward) and is not on the
-- invoice yet, or one total line. Lines are labelled by code in the item trigger.
create function private.admin_invoice_creator_lines(p_invoice uuid, p_single boolean)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invoices;
  v_count int;
  v_sum numeric;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v from public.invoices where id = p_invoice;
  if not found or v.status <> 'draft' or v.project_id is null then
    raise exception 'needs a draft invoice for a project' using errcode = 'P0001';
  end if;
  if p_single then
    select count(*), coalesce(sum(cc.creator_fee), 0) into v_count, v_sum
    from public.campaign_creators cc
    where cc.project_id = v.project_id and cc.creator_fee > 0
      and cc.status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                        'draft_approved', 'posted', 'reported', 'paid');
    if v_count = 0 then
      return 0;
    end if;
    insert into public.invoice_items (invoice_id, kind, description, unit_price, sort)
    values (p_invoice, 'creator_fee', 'Creator fees — ' || v_count || ' creator'
            || case when v_count = 1 then '' else 's' end, v_sum, 100);
    return 1;
  end if;
  insert into public.invoice_items (invoice_id, kind, campaign_creator_id, description, unit_price, sort)
  select p_invoice, 'creator_fee', cc.id, 'Creator fee', cc.creator_fee,
         100 + row_number() over (order by c.code)::int
  from public.campaign_creators cc
  join public.creators c on c.id = cc.creator_id
  where cc.project_id = v.project_id and cc.creator_fee > 0
    and cc.status in ('contracted', 'drafting', 'draft_submitted', 'changes_requested',
                      'draft_approved', 'posted', 'reported', 'paid')
    and not exists (select 1 from public.invoice_items it
                    where it.invoice_id = p_invoice and it.campaign_creator_id = cc.id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- New draft from a void invoice: same brand/project, lines (Mira fee recomputed), notes.
create function private.admin_replace_invoice(p_invoice uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invoices;
  v_new uuid;
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into v from public.invoices where id = p_invoice;
  if not found or v.status <> 'void' then
    raise exception 'void the invoice first' using errcode = 'P0001';
  end if;
  insert into public.invoices (brand_id, project_id, discount, agency_fee_override,
                               agency_fee_override_reason, notes, internal_notes, replaces_invoice_id)
  values (v.brand_id, v.project_id, 0, v.agency_fee_override, v.agency_fee_override_reason,
          v.notes, v.internal_notes, v.id)
  returning id into v_new;
  insert into public.invoice_items (invoice_id, kind, campaign_creator_id, description, qty, unit_price, sort)
  select v_new, it.kind, it.campaign_creator_id, it.description, it.qty, it.unit_price, it.sort
  from public.invoice_items it where it.invoice_id = v.id and it.kind <> 'agency_fee';
  update public.invoices set discount = v.discount where id = v_new;
  return v_new;
end;
$$;

-- D-18 advance policy: how much of this project's issued invoices is paid (warn below 50%).
create function private.admin_project_paid_ratio(p_project uuid)
returns table (invoiced numeric, paid numeric, ratio numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select coalesce(sum(i.total), 0), coalesce(sum(i.amount_paid), 0),
           round(coalesce(sum(i.amount_paid), 0) / nullif(sum(i.total), 0), 4)
    from public.invoices i
    where i.project_id = p_project and i.status in ('sent', 'partially_paid', 'paid');
end;
$$;

-- Payout totals for the admin Payouts tab (never shown to brands or creators).
create function private.admin_payout_totals()
returns table (owed numeric, paid_this_month numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select coalesce(sum(po.amount) filter (where po.status in ('pending', 'scheduled', 'failed')), 0),
           coalesce(sum(po.amount) filter (
             where po.status = 'paid'
               and (po.paid_at at time zone 'Asia/Karachi') >=
                   date_trunc('month', now() at time zone 'Asia/Karachi')), 0)
    from public.payouts po;
end;
$$;

-- Brand RPCs --------------------------------------------------------------------------------------

create function private.can_read_invoice(p_invoice uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin() or exists (
    select 1 from public.invoices i
    where i.id = p_invoice and i.status <> 'draft'
      and i.brand_id in (select private.my_brand_ids())
  );
$$;

create function private.brand_invoices_page(p_status text, p_cursor jsonb, p_limit int)
returns table (
  id uuid, number text, project_title text, status public.invoice_status, issue_date date,
  due_date date, total numeric, amount_paid numeric, balance numeric, has_pdf boolean,
  sent_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.number, p.title, i.status, i.issue_date, i.due_date, i.total, i.amount_paid,
         case when i.status = 'void' then 0 else i.total - i.amount_paid end,
         i.pdf_path is not null, i.sent_at
  from public.invoices i
  left join public.projects p on p.id = i.project_id
  where i.status <> 'draft'
    and i.brand_id in (select private.my_brand_ids())
    and (p_status is null
         or (p_status = 'unpaid' and i.status in ('sent', 'partially_paid'))
         or i.status::text = p_status)
    and (p_cursor is null
         or (i.sent_at, i.id) < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
  order by i.sent_at desc, i.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

create function private.brand_invoice(p_invoice uuid)
returns table (
  id uuid, number text, brand_name text, project_title text, status public.invoice_status,
  issue_date date, due_date date, creator_fees_total numeric, agency_fee numeric,
  other_total numeric, discount numeric, total numeric, amount_paid numeric, balance numeric,
  notes text, billing jsonb, has_pdf boolean, replaced_by text, replaces text
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.number, b.name, p.title, i.status, i.issue_date, i.due_date,
         i.creator_fees_total, i.agency_fee, i.other_total, i.discount, i.total, i.amount_paid,
         case when i.status = 'void' then 0 else i.total - i.amount_paid end,
         i.notes, i.billing_snapshot, i.pdf_path is not null,
         (select n.number from public.invoices n
          where n.replaces_invoice_id = i.id and n.status <> 'draft' limit 1),
         (select o.number from public.invoices o where o.id = i.replaces_invoice_id)
  from public.invoices i
  join public.brands b on b.id = i.brand_id
  left join public.projects p on p.id = i.project_id
  where i.id = p_invoice and private.can_read_invoice(p_invoice)
    and (private.is_admin() or i.status <> 'draft');
$$;

create function private.brand_invoice_items(p_invoice uuid)
returns table (id uuid, kind text, description text, qty numeric, unit_price numeric, amount numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select it.id, it.kind, it.description, it.qty, it.unit_price, it.amount
  from public.invoice_items it
  where it.invoice_id = p_invoice and private.can_read_invoice(p_invoice)
  order by it.sort, it.created_at, it.id;
$$;

create function private.brand_invoice_payments(p_invoice uuid)
returns table (id uuid, amount numeric, method text, reference text, received_at date)
language sql
stable
security definer
set search_path = ''
as $$
  select pm.id, pm.amount, pm.method, pm.reference, pm.received_at
  from public.payments pm
  where pm.invoice_id = p_invoice and pm.voided_at is null and private.can_read_invoice(p_invoice)
  order by pm.received_at, pm.created_at, pm.id;
$$;

create function private.brand_invoice_pdf(p_invoice uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select i.pdf_path from public.invoices i
  where i.id = p_invoice and i.status <> 'draft' and private.can_read_invoice(p_invoice);
$$;

create function private.brand_invoice_summary()
returns table (unpaid_count int, balance numeric, overdue_count int)
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int, coalesce(sum(i.total - i.amount_paid), 0),
         (count(*) filter (where i.due_date < current_date))::int
  from public.invoices i
  where i.status in ('sent', 'partially_paid') and i.brand_id in (select private.my_brand_ids());
$$;

-- Creator RPCs ------------------------------------------------------------------------------------

create function private.my_payouts_page(p_cursor jsonb, p_limit int)
returns table (
  id uuid, project_title text, brand_name text, amount numeric, status public.payout_status,
  method text, due_date date, paid_at timestamptz, proof_path text, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select po.id, p.title, b.name, po.amount, po.status, po.method, po.due_date, po.paid_at,
         case when po.status = 'paid' then po.proof_path end, po.created_at
  from public.payouts po
  left join public.projects p on p.id = po.project_id
  left join public.brands b on b.id = p.brand_id
  where po.creator_id = private.my_creator_id()
    and private.my_role() = 'creator'
    and (p_cursor is null
         or (po.created_at, po.id) < ((p_cursor->>'at')::timestamptz, (p_cursor->>'id')::uuid))
  order by po.created_at desc, po.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

create function private.my_payout_totals()
returns table (pending numeric, paid_this_month numeric, paid_total numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(po.amount) filter (where po.status in ('pending', 'scheduled', 'failed')), 0),
         coalesce(sum(po.amount) filter (
           where po.status = 'paid'
             and (po.paid_at at time zone 'Asia/Karachi') >=
                 date_trunc('month', now() at time zone 'Asia/Karachi')), 0),
         coalesce(sum(po.amount) filter (where po.status = 'paid'), 0)
  from public.payouts po
  where po.creator_id = private.my_creator_id() and private.my_role() = 'creator';
$$;

-- Grants ------------------------------------------------------------------------------------------

revoke all on function
  private.calc_agency_fee(numeric, numeric, numeric), private.setting_num(text, numeric),
  private.flag(text), private.recalc_invoice(uuid), private.guard_invoice(),
  private.after_invoice_change(), private.guard_invoice_item(), private.after_invoice_item(),
  private.guard_payment(), private.after_payment(), private.guard_payout(),
  private.payout_on_posted(), private.log_money_event(),
  private.admin_issue_invoice(uuid, date, date), private.admin_set_invoice_pdf(uuid, text),
  private.admin_invoice_creator_lines(uuid, boolean), private.admin_replace_invoice(uuid),
  private.admin_project_paid_ratio(uuid), private.admin_payout_totals(),
  private.can_read_invoice(uuid), private.brand_invoices_page(text, jsonb, int),
  private.brand_invoice(uuid), private.brand_invoice_items(uuid),
  private.brand_invoice_payments(uuid), private.brand_invoice_pdf(uuid),
  private.brand_invoice_summary(), private.my_payouts_page(jsonb, int), private.my_payout_totals()
from public;
grant execute on function
  private.calc_agency_fee(numeric, numeric, numeric), private.setting_num(text, numeric),
  private.flag(text), private.recalc_invoice(uuid),
  private.admin_issue_invoice(uuid, date, date), private.admin_set_invoice_pdf(uuid, text),
  private.admin_invoice_creator_lines(uuid, boolean), private.admin_replace_invoice(uuid),
  private.admin_project_paid_ratio(uuid), private.admin_payout_totals(),
  private.can_read_invoice(uuid), private.brand_invoices_page(text, jsonb, int),
  private.brand_invoice(uuid), private.brand_invoice_items(uuid),
  private.brand_invoice_payments(uuid), private.brand_invoice_pdf(uuid),
  private.brand_invoice_summary(), private.my_payouts_page(jsonb, int), private.my_payout_totals()
to authenticated;

-- Public wrappers (security invoker; the private functions do the checks) -------------------------

create function public.calc_agency_fee(p_fees numeric, p_pct numeric default 20, p_min numeric default 20000)
returns numeric
language sql immutable security invoker set search_path = ''
as $$ select private.calc_agency_fee(p_fees, p_pct, p_min); $$;

create function public.admin_issue_invoice(p_invoice uuid, p_issue_date date default null,
                                           p_due_date date default null)
returns text
language sql volatile security invoker set search_path = ''
as $$ select private.admin_issue_invoice(p_invoice, p_issue_date, p_due_date); $$;

create function public.admin_set_invoice_pdf(p_invoice uuid, p_path text)
returns void
language sql volatile security invoker set search_path = ''
as $$ select private.admin_set_invoice_pdf(p_invoice, p_path); $$;

create function public.admin_invoice_creator_lines(p_invoice uuid, p_single boolean default false)
returns int
language sql volatile security invoker set search_path = ''
as $$ select private.admin_invoice_creator_lines(p_invoice, p_single); $$;

create function public.admin_replace_invoice(p_invoice uuid)
returns uuid
language sql volatile security invoker set search_path = ''
as $$ select private.admin_replace_invoice(p_invoice); $$;

create function public.admin_project_paid_ratio(p_project uuid)
returns table (invoiced numeric, paid numeric, ratio numeric)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_project_paid_ratio(p_project); $$;

create function public.admin_payout_totals()
returns table (owed numeric, paid_this_month numeric)
language sql stable security invoker set search_path = ''
as $$ select * from private.admin_payout_totals(); $$;

create function public.brand_invoices_page(p_status text default null, p_cursor jsonb default null,
                                           p_limit int default 30)
returns table (
  id uuid, number text, project_title text, status public.invoice_status, issue_date date,
  due_date date, total numeric, amount_paid numeric, balance numeric, has_pdf boolean,
  sent_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_invoices_page(p_status, p_cursor, p_limit); $$;

create function public.brand_invoice(p_invoice uuid)
returns table (
  id uuid, number text, brand_name text, project_title text, status public.invoice_status,
  issue_date date, due_date date, creator_fees_total numeric, agency_fee numeric,
  other_total numeric, discount numeric, total numeric, amount_paid numeric, balance numeric,
  notes text, billing jsonb, has_pdf boolean, replaced_by text, replaces text
)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_invoice(p_invoice); $$;

create function public.brand_invoice_items(p_invoice uuid)
returns table (id uuid, kind text, description text, qty numeric, unit_price numeric, amount numeric)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_invoice_items(p_invoice); $$;

create function public.brand_invoice_payments(p_invoice uuid)
returns table (id uuid, amount numeric, method text, reference text, received_at date)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_invoice_payments(p_invoice); $$;

create function public.brand_invoice_pdf(p_invoice uuid)
returns text
language sql stable security invoker set search_path = ''
as $$ select private.brand_invoice_pdf(p_invoice); $$;

create function public.brand_invoice_summary()
returns table (unpaid_count int, balance numeric, overdue_count int)
language sql stable security invoker set search_path = ''
as $$ select * from private.brand_invoice_summary(); $$;

create function public.my_payouts_page(p_cursor jsonb default null, p_limit int default 30)
returns table (
  id uuid, project_title text, brand_name text, amount numeric, status public.payout_status,
  method text, due_date date, paid_at timestamptz, proof_path text, created_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_payouts_page(p_cursor, p_limit); $$;

create function public.my_payout_totals()
returns table (pending numeric, paid_this_month numeric, paid_total numeric)
language sql stable security invoker set search_path = ''
as $$ select * from private.my_payout_totals(); $$;

revoke all on function
  public.calc_agency_fee(numeric, numeric, numeric),
  public.admin_issue_invoice(uuid, date, date), public.admin_set_invoice_pdf(uuid, text),
  public.admin_invoice_creator_lines(uuid, boolean), public.admin_replace_invoice(uuid),
  public.admin_project_paid_ratio(uuid), public.admin_payout_totals(),
  public.brand_invoices_page(text, jsonb, int), public.brand_invoice(uuid),
  public.brand_invoice_items(uuid), public.brand_invoice_payments(uuid),
  public.brand_invoice_pdf(uuid), public.brand_invoice_summary(),
  public.my_payouts_page(jsonb, int), public.my_payout_totals()
from public, anon;
grant execute on function
  public.calc_agency_fee(numeric, numeric, numeric),
  public.admin_issue_invoice(uuid, date, date), public.admin_set_invoice_pdf(uuid, text),
  public.admin_invoice_creator_lines(uuid, boolean), public.admin_replace_invoice(uuid),
  public.admin_project_paid_ratio(uuid), public.admin_payout_totals(),
  public.brand_invoices_page(text, jsonb, int), public.brand_invoice(uuid),
  public.brand_invoice_items(uuid), public.brand_invoice_payments(uuid),
  public.brand_invoice_pdf(uuid), public.brand_invoice_summary(),
  public.my_payouts_page(jsonb, int), public.my_payout_totals()
to authenticated;
