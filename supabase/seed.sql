-- Safe to run again: existing settings are never overwritten.
insert into public.app_settings (key, value) values
  ('agency_fee_pct', '20'),
  ('agency_fee_min', '20000'),
  ('invoice_prefix', '"MC"'),
  ('bank_details', '{"bank_name": "", "account_title": "", "account_number": "", "iban": ""}'),
  ('non_circumvention_months', '12')
on conflict (key) do nothing;
