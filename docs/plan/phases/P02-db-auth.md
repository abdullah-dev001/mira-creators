# P02 — Database base + authentication

**Goal:** users can sign up as brand or creator, log in with email + password, log out; accounts wait for admin approval; routes are protected by role.

**Read:** `docs/plan/schema.md` sections **0001_base** and **0002_profiles_auth** only.

## Database
1. `supabase migration new 0001_base` → enums, `set_updated_at()`, `app_settings` + RLS.
2. `supabase migration new 0002_profiles_auth` → `profiles`, `handle_new_user`, `protect_profile_columns`, `is_admin()`, `my_role()`, `is_active()`, RLS.
3. `seed.sql`: app_settings rows. Document in PROGRESS.md how to make the first admin:
   sign up normally, then in SQL editor: `update public.profiles set role='admin', status='active' where id = (select id from auth.users where email='YOU@…');`
4. Supabase Auth settings (local `config.toml` and remote dashboard): email provider on, **"Confirm email" OFF for now** (no custom SMTP yet — the built-in mailer only sends to your own team addresses and about 2 emails per hour). Minimum password length 8. Accounts are protected by admin approval (`status = pending`) instead.
5. `npm run db:reset && npm run db:types`.

## Frontend
1. `features/auth/api.ts`: `useSession()` (from `supabase.auth.getSession` + `onAuthStateChange`, kept in a small context), `useMe()` (query `['me']` → profile row), `signIn`, `signUp(email, password, fullName, role)` (role in `options.data`), `signOut` (also `queryClient.clear()`), `updatePassword`.
2. Pages (website look — cream, centred card, logo on top):
   - `/login` — email, password, "Log in"; errors in plain words ("Email or password is wrong").
   - `/signup` — choose **I'm a brand** / **I'm a creator** (two cards), then name, email, password (zod: 8+ chars), "Create account".
   - `/pending` — "Your account is being reviewed. We'll message you on WhatsApp/email when it's ready." + Log out.
   - `/change-password` — shown when `must_change_password` is true (users created by admin with a temp password, P04).
   - `/forgot-password` — placeholder page: "Message us on WhatsApp to reset your password" (real flow in P16).
3. `app/guards.tsx`:
   - `RequireAuth` → no session → `/login?next=…`
   - `RequireActive` → status pending → `/pending`; suspended → message + log out
   - `RequireRole(['admin'])` etc. → wrong role → that role's home
   - `RedirectIfAuthed` on /login and /signup
   - `must_change_password` → `/change-password`
4. Role homes: admin `/app/admin`, brand `/app/brand`, creator `/app/creator` (empty pages for now).

## Done when
- [ ] Sign up as brand and as creator → lands on `/pending`.
- [ ] After SQL approval (status active) → lands on the role home. Admin made by SQL lands on admin home.
- [ ] A creator typing `/app/admin` is redirected. Logged-out user is sent to `/login`.
- [ ] Trying `update profiles set role='admin'` as a normal user from the client fails (test once in the browser console).
- [ ] Build + lint pass, migrations reset cleanly, types regenerated, PROGRESS.md, commit.

## Don't
Build the app shell or any admin screens. No forgot-password emails.
