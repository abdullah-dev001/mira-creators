# Launch guide — moving Mira Creators to PROD

For: the founder. Do it in one quiet sitting (about 2 hours). Do the steps in order.
You type every password and secret yourself. Never paste them into a file in this project, into chat, or into git.

**For this launch:** PROD stays on the Supabase **Free** plan, there is **no custom SMTP / Resend** (no emails are sent), and **leaked-password protection is skipped** (Pro only). Section O says how to add them later.

## Launch day checklist

1. Check CI on `main` is green, open Supabase, Vercel and Cloudflare, and run `brew install postgresql@17` once (A).
2. Back up DEV: `sh scripts/launch/backup.sh dev`, then move the files to your private folder (B).
3. Create the `mira-prod` project on the **Free** plan, same region as DEV, and copy its `<prod-ref>` (C).
4. Push the database: `npx supabase db push --remote=<prod-ref> --include-seed` (D).
5. Deploy the functions: `npx supabase functions deploy --remote=<prod-ref> --use-api` (E, step 12).
6. Turnstile: add your domains in Cloudflare and put `TURNSTILE_SECRET` in PROD's function secrets (I, step 13).
7. Copy the real data: review, mark, export, import, then remove `launch-data/` (F).
8. PROD auth: set Site URL and redirect URLs, **Confirm email OFF**, minimum password length 8 (H).
9. Vercel Production variables: PROD URL, publishable key, site key, `VITE_EMAIL_AUTH_ENABLED=false`; **Redeploy** (J, steps 30–31).
10. Check DEV for leads and applications that arrived after your export (step 32).
11. Create your admin account on PROD and log in (K, steps 33–35).
12. Create logins for the real brands and creators; send each temporary password on WhatsApp (step 36).
13. Run the live checks in a private window (L).
14. Take the first PROD backup, `sh scripts/launch/backup.sh <prod-ref>`, and set a **Monday** reminder (M).
15. Finish the launch checklist: legal PDFs, tests on a real Android and iPhone, tag `v1.0.0`.

**Words used here**
- **DEV** = the Supabase project `mira-dev` we use today. It holds real website leads.
- **PROD** = the new Supabase project for real users.
- **Terminal** = the Terminal app, opened in the project folder (`cd` into `mira-creators`).
- `<prod-ref>` = the 20-letter id of the PROD project (Supabase → Project Settings → General → Project ID).

The project folder stays **linked to DEV** the whole time. Every PROD command below says `--remote=<prod-ref>` on purpose. `npm run db:*` commands always act on DEV, never on PROD.

---

## A. Before you start

1. Check that the last GitHub Actions run on `main` is green (GitHub → Actions → "CI"). That run proves every migration builds a fresh database from zero. Don't launch while it is red.
2. Have these open and logged in: Supabase, Vercel and Cloudflare (Turnstile).
3. Install the database tools once: `brew install postgresql@17` (backups need version 17). Then check `psql --version`. If `psql` is missing, run `brew install libpq && brew link --force libpq`.
4. Make a private folder outside this project for backups, for example an encrypted disk or a private Google Drive folder.

## B. Back up DEV first

5. In Terminal:
   ```
   sh scripts/launch/backup.sh dev
   ```
   It writes a schema file and a data file into `backups/`. Both lines must start with `OK`. If it asks for a password, type the DEV database password.
6. Move both files to your private backup folder. They contain personal data. (`backups/` is ignored by git.)

## C. Create PROD

7. Supabase → New project. Name: `mira-prod`. Region: **the same region as DEV** (DEV → Project Settings → General shows it). Make a long database password and save it in your password manager.
8. Stay on the **Free** plan (it allows 2 active projects: DEV and PROD). Know what that means:
   - **Pausing:** Supabase pauses a Free project that had very little use for 7 days. The site's forms and logins then stop working. Supabase emails a warning first; opening the project in the dashboard or using the site counts as activity.
   - **Restoring:** Supabase dashboard → your organization → the paused project → **Resume project** → confirm. Data and settings come back. This button works for **90 days** after the pause. DEV can pause too; restore it the same way.
   - **No automatic backups.** The weekly backup in section M is required.
9. Copy the `<prod-ref>` (Project Settings → General → Project ID).

## D. Database: push all migrations

10. In Terminal:
    ```
    npx supabase db push --remote=<prod-ref> --include-seed
    ```
    It asks for the PROD database password. It applies every file in `supabase/migrations/` in order, then `supabase/seed.sql` (the default app settings).
11. Check: PROD → Table Editor shows tables like `brands`, `leads`, `invoices`. PROD → Storage shows 9 buckets: `announcement-images`, `avatars`, `brand-logos`, `deliverables`, `creator-samples`, `message-files`, `reports`, `invoices`, `payment-proofs`.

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

## G. Email: not set up for now

21. Do not set up custom SMTP or Resend. Leave PROD → Authentication → Emails → SMTP Settings **off**. Supabase's built-in sender only delivers to members of your Supabase team, so the app must not depend on email.
22. When a brand or creator forgets their password, "Forgot password" sends them to WhatsApp. In the admin, open their brand or creator drawer → **Reset password**, and send them the temporary password privately.
23. That button does not work for your own admin account. Keep your admin password in your password manager (see section N if you lose it).
24. New brand people who use `/signup` get no confirmation email. Their account waits as "pending" until you approve it.

## H. Auth settings (PROD → Authentication)

25. **URL Configuration**
    - Site URL: `https://miracreators.online`
    - Redirect URLs: `https://miracreators.online/**` and `https://www.miracreators.online/**`
26. **Sign In / Providers → Email**:
    - Confirm email: **OFF** (no email can be sent, so ON would block every new signup; accounts still need your approval)
    - Minimum password length: **8**
    - Email OTP expiry: `3600` (only matters once email is on)
27. **Leaked password protection**: skip, it is Pro only. Supabase's security advisor will keep listing it; that is expected.
28. Email templates: nothing to do while email is off.

## I. Turnstile

29. Cloudflare → Turnstile → your widget → Hostnames: `miracreators.online` and `www.miracreators.online` (keep `localhost` for testing). Copy the **site key** for step 30 and the **secret key** for step 13.

## J. Switch the website to PROD (Vercel)

30. Vercel → the project → Settings → Environment Variables. For **Production** only (leave Preview and Development on DEV):
    - `VITE_SUPABASE_URL` = PROD URL (Project Settings → API → Project URL)
    - `VITE_SUPABASE_PUBLISHABLE_KEY` = PROD **publishable** key (never the secret key)
    - `VITE_TURNSTILE_SITE_KEY` = the site key from step 29
    - `VITE_EMAIL_AUTH_ENABLED` = `false`. It stays off, so "Forgot password" points to WhatsApp.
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
    - Open `/forgot-password`: it shows the WhatsApp option, not an email form.
    - Sign up once at `/signup` with a spare address: you land on "pending". Reject it in the admin.
    - Use **Reset password** on one real login you are about to hand over, and log in with the temporary password.
    - Open a report PDF and an invoice PDF as admin.
    - Play a Drive video preview.
    If anything is blocked, the browser console shows "Content-Security-Policy". Send me the message. The policy is in `vercel.json`.

## M. Weekly backup (every Monday, REQUIRED)

38. The Free plan keeps **no backups you can use**. This is your only copy:
    ```
    sh scripts/launch/backup.sh <prod-ref>
    ```
    It runs `supabase db dump` without Docker and writes `backups/prod-schema-<date>.sql` and `backups/prod-data-<date>.sql`. Both lines must start with `OK`. Move both files to your private backup folder and delete them from the project.
39. Uploaded files (Storage) are not in these dumps. Once a month, download the `invoices`, `reports` and `payment-proofs` buckets from PROD → Storage.

## N. If something breaks

- **The new deploy is broken (pages, buttons):** Vercel → Deployments → pick the last good one → **Instant Rollback**. Takes seconds and the database is untouched.
- **PROD itself is the problem and you need the old site back now:** Vercel → Environment Variables (Production) → put the three `VITE_` values back to the DEV ones, set `VITE_EMAIL_AUTH_ENABLED` to `false`, then Redeploy. The site runs on DEV again. Anything entered on PROD in the meantime stays on PROD.
- **The site loads but forms and logins fail:** PROD is probably paused. Resume it (step 8).
- **You lost your own admin password:** PROD → SQL editor, run this with a new strong password, then delete the query from the editor's history:
  `update auth.users set encrypted_password = extensions.crypt('NEW_PASSWORD', extensions.gen_salt('bf')) where email = 'YOUR_EMAIL';`
- **Data was damaged:** restore from your latest weekly dump. There are no daily backups on Free. Ask me first.
- **A database change is needed:** never edit an old migration. Ask for a new one. It is tested on DEV and in CI, then you run `npx supabase db push --remote=<prod-ref>`.

## O. Notes for later

- **Supabase Pro** (when real money is at stake): no pausing, daily backups, and leaked-password protection (switch it on under Authentication).
- **Email** (self-service password reset): in Resend, verify `miracreators.online` (add the SPF, DKIM and DMARC records) and create a sending-only API key. PROD → Authentication → Emails → SMTP Settings: host `smtp.resend.com`, port `465`, user `resend`, password = the key, sender `no-reply@miracreators.online`. Then turn **Confirm email** ON, set `VITE_EMAIL_AUTH_ENABLED=true` in Vercel, redeploy, and test `/forgot-password`.

- Adding a custom domain to Supabase later (for example `api.miracreators.online`) means that domain must be added to the Content-Security-Policy in `vercel.json` (`connect-src`, `img-src`, `media-src`).
- HSTS is on for 2 years. Only add `preload` once every subdomain is HTTPS for good.
- DEV stays the development project and keeps its real leads. Never reset it.
