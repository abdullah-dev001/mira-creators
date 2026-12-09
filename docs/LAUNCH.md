# Launch guide — moving Mira Creators to PROD

For: the founder. Do it in one quiet sitting (about 2 hours). Do the steps in order.
You type every password and secret yourself. Never paste them into a file in this project, into chat, or into git.

**Words used here**
- **DEV** = the Supabase project `mira-dev` we use today. It holds real website leads.
- **PROD** = the new Supabase project for real users.
- **Terminal** = the Terminal app, opened in the project folder (`cd` into `mira-creators`).
- `<prod-ref>` = the 20-letter id of the PROD project (Supabase → Project Settings → General → Project ID).

The project folder stays **linked to DEV** the whole time. Every PROD command below says `--remote=<prod-ref>` on purpose. `npm run db:*` commands always act on DEV, never on PROD.

---

## A. Before you start

1. Check that the last GitHub Actions run on `main` is green (GitHub → Actions → "CI"). That run proves every migration builds a fresh database from zero. Don't launch while it is red.
2. Have these open and logged in: Supabase, Vercel, Resend (resend.com), Cloudflare (Turnstile), and the place where your domain's DNS is managed.
3. Check you have `psql` installed: run `psql --version` in Terminal. If it is missing, run `brew install libpq && brew link --force libpq`.
4. Make a private folder outside this project for backups, for example an encrypted disk or a private Google Drive folder.

## B. Back up DEV first

5. In Terminal, run each line below. Each one asks for the DEV database password:
   ```
   mkdir -p backups
   npx supabase db dump --remote -f backups/dev-schema-$(date +%F).sql
   npx supabase db dump --remote --data-only --use-copy -f backups/dev-data-$(date +%F).sql
   ```
6. Move both files to your private backup folder. They contain personal data. (`backups/` is ignored by git.)

## C. Create PROD

7. Supabase → New project. Name: `mira-prod`. Region: **the same region as DEV** (DEV → Project Settings → General shows it). Make a long database password and save it in your password manager.
8. Upgrade PROD to the **Pro** plan (Organization → Billing). Pro means no pausing, daily backups, and leaked-password protection.
9. Copy the `<prod-ref>` (Project Settings → General → Project ID).

## D. Database: push all migrations

10. In Terminal:
    ```
    npx supabase db push --remote=<prod-ref> --include-seed
    ```
    It asks for the PROD database password. It applies every file in `supabase/migrations/` in order, then `supabase/seed.sql` (the default app settings).
11. Check: PROD → Table Editor shows tables like `brands`, `leads`, `invoices`. PROD → Storage shows 8 buckets: `avatars`, `brand-logos`, `deliverables`, `creator-samples`, `message-files`, `reports`, `invoices`, `payment-proofs`.

## E. Edge functions and secrets

12. Deploy all four functions to PROD:
    ```
    npx supabase functions deploy --remote=<prod-ref> --use-api
    ```
    This deploys `submit-lead`, `submit-creator-application`, `admin-create-user` and `admin-reset-password`. The JWT settings come from `supabase/config.jsonc`: the two website forms are open, the two admin functions need a login.
13. PROD → Edge Functions → Secrets → Add: `TURNSTILE_SECRET` = the secret key from Cloudflare Turnstile (step 29). Type it there yourself. `SUPABASE_URL` and the service keys are added by Supabase automatically, so don't add them.

## F. Copy the REAL data from DEV to PROD

Only these move: website leads, creator applications, app settings, and the brands and creators **you** mark as real (with their services, private details and admin notes).
Nothing else moves: no logins, projects, campaigns, messages, files or invoices, and no test data (anything with a `@mira.dev` login, "Test Lawn", "Test Project"). Real people get fresh logins on PROD with "Create login" (step 36).

14. Get both connection strings: in each project, click **Connect** → "Session pooler" → copy the URI. Put your password in where it says `[YOUR-PASSWORD]`. In Terminal (this window only, nothing is saved):
    ```
    export DEV_DB='postgresql://...dev...'
    export PROD_DB='postgresql://...prod...'
    ```
15. List brands and creators on DEV:
    ```
    psql "$DEV_DB" -f scripts/launch/review-dev.sql
    ```
    `looks_like_test = t` is a hint only. Decide yourself which ones are real.
16. Open `scripts/launch/export-dev.sql` and edit the two lines marked `EDIT`. Put the real ids inside the braces, separated by commas:
    `select set_config('mira.real_brands', '{id1,id2}', false);`
    Leave `'{}'` if there are none. Don't commit this edit.
17. Export. This only reads DEV, and the script ends with a rollback:
    ```
    mkdir -p launch-data
    psql "$DEV_DB" -f scripts/launch/export-dev.sql
    ```
    If it says "look like test data", you picked a test brand or creator. Fix the ids and run it again. Write down the time you ran it.
18. Import into PROD (all or nothing):
    ```
    psql "$PROD_DB" -f scripts/launch/import-prod.sql
    ```
    The counts at the end must match step 17.
    If it fails on `session_replication_role`, delete that one line from the script and run it again. Nothing was kept from the failed run.
19. Move the `launch-data/` folder to your private backup folder (it holds personal data), then delete it from the project.
20. Brand logos were not copied. Upload them again later in Admin → Brands.

## G. Email (Resend) for miracreators.online

21. Resend → Domains → Add domain → `miracreators.online`. Add the DNS records Resend shows (SPF/MX and DKIM, usually on `send.miracreators.online`) where your DNS is managed. Also add a TXT record `_dmarc` with the value `v=DMARC1; p=none;`. Wait until Resend says **Verified**.
22. Resend → API Keys → Create. Permission: "Sending access", domain `miracreators.online`. Copy the key once.
23. PROD → Authentication → Emails → SMTP Settings → Enable custom SMTP:
    - Sender email: `no-reply@miracreators.online` · Sender name: `Mira Creators`
    - Host: `smtp.resend.com` · Port: `465` · Username: `resend` · Password: the API key from step 22
24. PROD → Authentication → Rate limits: raise "emails sent per hour" to about 30.

## H. Auth settings (PROD → Authentication)

25. **URL Configuration**
    - Site URL: `https://miracreators.online`
    - Redirect URLs: `https://miracreators.online/**` and `https://www.miracreators.online/**`
26. **Sign In / Providers → Email**:
    - Confirm email: **ON**
    - Minimum password length: **8**
    - Email OTP expiry: `3600` (1 hour; the pages say links last 1 hour)
27. **Leaked password protection** (Pro): **ON** (Authentication → Sign In / Providers → Email, or Attack Protection).
28. Optional: Authentication → Emails → Templates. Put the Mira logo and an aubergine button in "Confirm signup" and "Reset password". Keep `{{ .ConfirmationURL }}` as the link.

## I. Turnstile

29. Cloudflare → Turnstile → your widget → Hostnames: `miracreators.online` and `www.miracreators.online` (keep `localhost` for testing). Copy the **site key** for step 30 and the **secret key** for step 13.

## J. Switch the website to PROD (Vercel)

30. Vercel → the project → Settings → Environment Variables. For **Production** only (leave Preview and Development on DEV):
    - `VITE_SUPABASE_URL` = PROD URL (Project Settings → API → Project URL)
    - `VITE_SUPABASE_PUBLISHABLE_KEY` = PROD **publishable** key (never the secret key)
    - `VITE_TURNSTILE_SITE_KEY` = the site key from step 29
    - `VITE_EMAIL_AUTH_ENABLED` = `true`. This switches on "Forgot password" by email. Only do it once step 23 works.
31. Vercel → Deployments → the latest production deployment → **Redeploy**. The variables are built into the code, so this step is required.
32. On DEV, check for leads that arrived after your export time (step 17). DEV → SQL editor:
    `select * from public.leads where created_at > '2026-12-31 18:00+05';` (use your time). Use the same query for `creator_applications`. Add any you find by hand in the PROD admin.

## K. Your admin account

33. PROD → Authentication → Users → **Add user** → your email + a strong password, tick "Auto Confirm User".
34. PROD → SQL editor:
    ```
    update public.profiles set role = 'admin', status = 'active'
    where id = (select id from auth.users where email = 'YOUR_EMAIL');
    ```
35. Log in at `https://miracreators.online/login`. Check: Leads and Applications show the copied data; Brands and Creators show the real ones.
36. For each real brand and creator who should log in: Admin → their drawer → **Create login**. Send them the temporary password privately (WhatsApp). They must change it at first login.

## L. Quick checks on the live site

37. In a private browser window:
    - Send `/brief` and `/creators/apply` once each, with the name "LAUNCH TEST". Then set both to Lost / Rejected in the admin.
    - Try `/forgot-password` with your email. The reset email arrives from `no-reply@miracreators.online`.
    - Open a report PDF and an invoice PDF as admin.
    - Play a Drive video preview.
    If anything is blocked, the browser console shows "Content-Security-Policy". Send me the message. The policy is in `vercel.json`.

## M. Weekly backup (every Monday)

38. Pro already keeps daily backups (PROD → Database → Backups). Also keep your own copy each week:
    ```
    mkdir -p backups
    npx supabase db dump --remote=<prod-ref> -f backups/prod-schema-$(date +%F).sql
    npx supabase db dump --remote=<prod-ref> --data-only --use-copy -f backups/prod-data-$(date +%F).sql
    ```
    Move both files to your private backup folder and delete them from the project. Uploaded files (Storage) are not in these dumps. Once a month, download the `invoices` and `reports` buckets from PROD → Storage.

## N. If something breaks

- **The new deploy is broken (pages, buttons):** Vercel → Deployments → pick the last good one → **Instant Rollback**. Takes seconds and the database is untouched.
- **PROD itself is the problem and you need the old site back now:** Vercel → Environment Variables (Production) → put the three `VITE_` values back to the DEV ones, set `VITE_EMAIL_AUTH_ENABLED` to `false`, then Redeploy. The site runs on DEV again. Anything entered on PROD in the meantime stays on PROD.
- **Reset emails fail or bounce:** set `VITE_EMAIL_AUTH_ENABLED` = `false` and Redeploy. "Forgot password" goes back to WhatsApp. Check Resend → Logs.
- **Data was damaged:** PROD → Database → Backups → restore a daily backup, or restore your weekly dump. Ask me first.
- **A database change is needed:** never edit an old migration. Ask for a new one. It is tested on DEV and in CI, then you run `npx supabase db push --remote=<prod-ref>`.

## O. Notes for later

- Adding a custom domain to Supabase later (for example `api.miracreators.online`) means that domain must be added to the Content-Security-Policy in `vercel.json` (`connect-src`, `img-src`, `media-src`).
- HSTS is on for 2 years. Only add `preload` once every subdomain is HTTPS for good.
- DEV stays the development project and keeps its real leads. Never reset it.
