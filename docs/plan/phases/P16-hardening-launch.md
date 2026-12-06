# P16 — Hardening and launch

**Goal:** prove the security rules, make it fast, turn on email, deploy.

## 1. RLS test suite (pgTAP, `supabase test db`)
Create test users for: admin, brand A member, brand B member, creator X (on brand A campaign), creator Y (not on it). Test at least:
- brand A cannot select creators/creator_private/other brands/brand B projects/payouts/message threads of others
- brand A sees only `brand_shortlist` columns (no handle, name, user_id)
- creator X sees only own campaign rows, own payouts, `brand_public` of brand A; cannot see invoices, agency fee, other creators
- creator Y sees nothing of brand A
- nobody but admin can change `profiles.role/status`
- a brand↔creator thread insert fails (check constraint)
- message masking cases (from P10)
- anon can read `services` only; anon cannot insert into leads directly
Run in CI (GitHub Actions: `supabase start` + `supabase test db`) if possible.

## 2. Checks
- Supabase advisors (security + performance) → fix all; `supabase db lint`.
- Indexes on all FKs and common filters (migration `0014_indexes`).
- Bundle: `vite build` report, each role chunk small; images compressed; fonts subset (latin + latin-ext only).
- Error tracking (optional): Sentry free tier.

## 3. Email (needs a domain)
1. Set up Resend (or Brevo) with your domain (SPF/DKIM). Add as **custom SMTP** in Supabase Auth. The built-in mailer only reaches your own team addresses and about 2 emails per hour, so this is required before real users get emails.
2. Branded email templates (logo, aubergine button).
3. Turn on **Confirm email** for self-signup.
4. **Forgot password** (deferred feature): `/forgot-password` → `supabase.auth.resetPasswordForEmail(email, { redirectTo: SITE_URL + '/reset-password' })`; `/reset-password` listens for the `PASSWORD_RECOVERY` auth event, then `updateUser({ password })`. Add the redirect URL to Auth → URL configuration.
5. Optional: `send-email` edge function for notification copies.

## 4. Deploy
- Vercel or Cloudflare Pages: build `npm run build`, output `dist`, SPA rewrite `/* → /index.html` (keep prerendered pages first).
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. Edge function secrets via `supabase secrets set`.
- Supabase: upgrade to **Pro** at launch (no pausing, daily backups); set Site URL and redirect URLs to the real domain; `supabase db push` migrations; create the admin by SQL.
- Weekly extra backup: `supabase db dump` to a private place.

## 5. Launch checklist
- [ ] Terms, privacy policy, creator agreement (with 12-month non-circumvention) and brand agreement ready as PDFs.
- [ ] Real brand/creator showcase only with permission.
- [ ] Test the full flow on a real iPhone and Android phone.
- [ ] PROGRESS.md final, tag `v1.0.0`.
