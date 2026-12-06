# P04 — Brands, creators and user management (admin)

**Goal:** admin can manage brands, their members, creators (public + private data) and approve accounts.

**Read:** `schema.md` **0003_brands**, **0004_creators**.

## Database
1. Migration `0003_brands`, `0004_creators` (tables, helpers, RLS, `brand_public` view, buckets avatars + brand-logos).
2. Function `next_creator_code(city text)` → e.g. Lahore → `LH-08` (prefix map: Lahore LH, Karachi KR, Islamabad IS, Rawalpindi RW, Faisalabad FS, other XX).
3. Seed: 3 brands, 10 creators with private rows (fake data).

## Edge function `admin-create-user`
- Caller must be admin (check JWT → profiles). Uses the secret key.
- Input: email, full_name, role (brand|creator), brand_id or creator_id to link, temp password.
- Creates the auth user with `email_confirm: true`, sets profile `status='active'`, `must_change_password=true`, links `brand_members` or `creators.user_id`.
- Returns ok. Admin then sends the login + temp password on WhatsApp. (No email needed.)

## Frontend (admin)
1. **Brands & leads → Brands list**: table (name, industry, city, active services, status), search, "New brand".
   **Brand detail**: profile form, logo upload, members (list + "Add member" → admin-create-user), internal notes, tabs that later fill in (Projects, Invoices, Services).
2. **Creators list**: filters (city, niche, tier, platform, status, vetted), table with code, city, niches, follower range, ER, status. "Add creator".
   **Creator detail**: two clearly separated cards — *Visible to brands* (creators table) and *Private — admin only* (creator_private: handles, exact followers, phone, payout). "Create login" button → admin-create-user.
3. **Pending accounts** (in Settings or Home): list of `profiles.status='pending'` with role; actions: Approve (→ active; for brand ask which brand to link or create one; for creator create/link creators row), Reject (suspended).
4. Query keys: `['brands', filters]`, `['brand', id]`, `['creators', filters]`, `['creator', id]`, `['pending-accounts']`. Invalidate on mutations.

## Done when
- [ ] Admin can create a brand, add a member with a temp password, that member logs in, is forced to change password, then sees the brand home.
- [ ] Admin can create a creator, fill private data, create their login.
- [ ] As a brand user, `select * from creators` and `creator_private` from the browser console returns nothing.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.
