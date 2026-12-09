-- Fix for 0017: merge_creator_private ran its UPDATE as definer before RLS checked the INSERT, so a
-- non-admin "insert" into creator_private became an update of someone's row. Merging is now done
-- only for admins and trusted system calls (auth.uid() is null); anyone else's insert goes on to
-- RLS as before (and is refused).
create or replace function private.merge_creator_private()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not private.is_admin() then
    return new;
  end if;
  update public.creator_private c set
    legal_name = coalesce(new.legal_name, c.legal_name),
    instagram_handle = coalesce(new.instagram_handle, c.instagram_handle),
    tiktok_handle = coalesce(new.tiktok_handle, c.tiktok_handle),
    youtube_url = coalesce(new.youtube_url, c.youtube_url),
    followers_exact = coalesce(new.followers_exact, c.followers_exact),
    phone = coalesce(new.phone, c.phone),
    email = coalesce(new.email, c.email),
    payout_method = coalesce(new.payout_method, c.payout_method),
    payout_account = coalesce(new.payout_account, c.payout_account),
    cnic_last4 = coalesce(new.cnic_last4, c.cnic_last4),
    rate_card = coalesce(new.rate_card, c.rate_card)
  where c.creator_id = new.creator_id;
  if found then
    return null;
  end if;
  return new;
end;
$$;
