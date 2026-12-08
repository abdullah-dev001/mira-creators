-- Privacy fix: admin judgement about a creator (notes, rating) moves out of creator_private, which
-- the creator can read, into creator_admin, which only an active admin can read or write.
-- rate_card stays in creator_private: the creator reads it, the trigger from 0004 blocks edits.

create table public.creator_admin (
  creator_id uuid primary key references public.creators (id) on delete cascade,
  admin_notes text check (char_length(admin_notes) <= 8000),
  rating int check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.creator_admin
  for each row execute function private.set_updated_at();

alter table public.creator_admin enable row level security;
revoke all on table public.creator_admin from anon, authenticated;
grant select, insert, update, delete on table public.creator_admin to authenticated;
grant all on table public.creator_admin to service_role;

create policy creator_admin_select on public.creator_admin for select to authenticated
  using ((select private.is_admin()));
create policy creator_admin_insert on public.creator_admin for insert to authenticated
  with check ((select private.is_admin()));
create policy creator_admin_update on public.creator_admin for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
create policy creator_admin_delete on public.creator_admin for delete to authenticated
  using ((select private.is_admin()));

-- Keep every existing value, then remove the columns from the creator-readable table.
insert into public.creator_admin (creator_id, admin_notes, rating)
select creator_id, admin_notes, rating
from public.creator_private
where admin_notes is not null or rating is not null
on conflict (creator_id) do update
  set admin_notes = excluded.admin_notes, rating = excluded.rating;

alter table public.creator_private drop column admin_notes, drop column rating;
