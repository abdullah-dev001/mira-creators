# Guide: public website, login and signup

Who reads this: the founder and anyone testing the app.
Simple English. One screen per section, in the order a visitor meets them.
"D-xx" = a line in `docs/context/06-decisions-log.md`. "Rule n" = a hard rule in `CLAUDE.md`.

Contents
- [Shared parts (header, footer, mobile menu)](#shared-parts)
- [/ Landing page](#landing-page)
- [/services/:slug Service pages](#service-pages)
- [/brief Brand brief form](#brief)
- [/creators/apply Creator application form](#creators-apply)
- [404 page](#404)
- [/login](#login)
- [/signup](#signup)
- [/pending](#pending)
- [/change-password](#change-password)
- [/forgot-password](#forgot-password)
- [/reset-password](#reset-password)
- [Account suspended screen](#suspended)
- [Account error screen](#account-error)
- [/kit/:token Public media kit](#public-media-kit)
- [Offline page](#offline)

---

## Shared parts

The website uses the cream brand theme (D-13). No prices anywhere (Rule 11, D-15).
The website never loads app code or a service worker (D-47).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Logo (top left) | Goes to `/`. | Brand (D-05). |
| Nav links | Services, Creators, How it works, Platform. Each jumps to a section of the landing page. | Short page, anchor links. |
| "Join as a creator" button | Opens `/creators/apply`. | Creator lead capture (D-29). |
| "Start a campaign" button | Opens `/brief`. Hidden below 640px (use the menu). | Brand lead capture (D-29). |
| Hamburger menu | Shows below 860px. Same 4 links + "Join as a creator" + "Start a campaign". Closes on Escape, on a tap outside, or when the screen gets wider. | Tablet and phone navigation. |
| Footer: Services | Links to all 7 service pages. | SEO + navigation. |
| Footer: Company | How it works, For creators, Dashboard (all anchors on `/`). | |
| Footer: Contact | Email (miracreatorsofficial@gmail.com, D-23), WhatsApp (+92 318 4840738, D-22), Instagram. | Official contacts. |
| "© 2026 Mira Creators" | Copyright line. | |

Not on the website:
- "Log in" link in the header, the phone menu and the footer (→ `/login`).
- No prices, packages or the Mira fee % (Rule 11, D-15, D-21).
- No real brand logos or creator names (D-20).

Mobile (390px): hamburger menu instead of nav links; only "Join as a creator" shows in the header.

---

## Landing page

Route: `/` (prerendered for SEO).
Purpose: explain Mira and send brands to `/brief` and creators to `/creators/apply`.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Hero chip | "Lawn, pret & skincare brands in Pakistan". | Niche (D-03, D-16). |
| Hero title + text | "Creators that sell your next collection." + one paragraph. | Positioning (D-16). |
| "Start a campaign" button | Opens `/brief`. | D-29. |
| "I'm a creator" button | Scrolls to the Creators section. | |
| Campaign preview card | A sample campaign card (picture of the dashboard). | Shows the product (D-07). |
| Services section | 3 core cards (Influencer Marketing, Social Media Management, UGC Videos) with 3 bullets and "Learn more" → service page. Then "Also available for our brands": AI Automation, Shopify Store Setup, Web Development, App Development. | D-02. |
| How it works | 4 steps: Brief, Shortlist, Creators post, Report. | |
| Creators section | 4 sample cards: code (LH-07, KH-12, IS-03, LH-21), niche, city, platform + follower range, engagement. Text "Sample profiles shown." Button "Join as a creator". | Shows the anonymous code style brands get (D-06, D-20). |
| Platform section | Features (Approvals, Drafts, Reports, Invoices) + a dashboard mock with "Approve" / "Pass". | Sells the dashboard (D-07). |
| Why Mira | 5 points: Clear fees, Vetted creators, One dashboard, Sales not only views, Lawn & skincare only. | Fees shown separately (D-04). |
| CTA band | "Planning your Eid or lawn launch?" + "Start a campaign" (→ `/brief`) + "WhatsApp us" + email link. | Lead capture, WhatsApp fallback (D-29). |

Mobile (390px): one column; how-it-works is 2×2; creator cards 2 per row.

---

## Service pages

Route: `/services/:slug` — slugs: `influencer-marketing`, `social-media-management`, `ugc-videos`, `ai-automation`, `shopify-store-setup`, `web-development`, `app-development`. A wrong slug shows the 404 page.
Purpose: one page per service, for SEO and for brands who want detail.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Breadcrumb | Home / Services / service name. | Navigation, SEO. |
| Chip | "Core service" or "Also available for our brands". | D-02. |
| Title + lead | Service name and one paragraph. | |
| "Send a brief" button | → `/brief?service=<service>` (service preselected). "Start on WhatsApp" is the secondary button. | Every enquiry becomes a lead row (D-29). |
| "See how it works" button | Scrolls to the Process section. | |
| Facts card | 3 facts, e.g. Timeline / Creators / You approve. | Quick answers, no prices (Rule 11). |
| What we handle for you | Cards with what is included. | |
| The process | 4 steps with "when" labels. | |
| For who / Deliverables | Who it suits + chips of deliverables. | |
| Built for lawn and skincare | 3 niche cards. | D-03. |
| Results | What the report shows. | D-08 (manual reports). |
| Pairs well with | Links to 3 other services. | Upsell (D-02). |
| CTA band | Service-specific title + "Send a brief" + "WhatsApp us". | |

Mobile (390px): one column; buttons full width.

---

## Brief

Route: `/brief` (also `/brief?service=<slug>` preselects the service, e.g. `?service=ugc-videos`).
Purpose: a brand sends its brief. Creates a row in `leads` (source "Website brief").

Left column: "For brands" chip, title "Send us your brief.", 3 steps, "Prefer WhatsApp? Message us there."

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Your name | Required, 2–120 chars. Error: "Enter your name". | Who to call. |
| Brand name | Required, 1–120 chars. Error: "Enter your brand name". | Becomes the brand name on "Convert to brand". |
| Email | Required, valid email. Error: "Enter a valid email". | Contact; duplicate check. |
| WhatsApp number | Required. Must be a Pakistani mobile (0300 1234567, +92 300…, 92300…, 0092…). Stored as +923XXXXXXXXX. Error: "Enter a Pakistani WhatsApp number, e.g. 0300 1234567". | Mira works on WhatsApp (D-01). |
| Service dropdown | Not sure yet (empty) · Influencer marketing · Social media management · UGC videos · AI automation · Shopify store setup · Web development · App development. | Routes the lead. Admin filters leads by service. |
| Budget range dropdown | Choose one (empty) · Under PKR 100,000 · PKR 100,000 – 300,000 · PKR 300,000 – 700,000 · Over PKR 700,000 · Not sure yet. | The visitor's budget, never our prices (D-29, Rule 11). |
| Launch date dropdown | Choose one (empty) · Within 2 weeks · This month · In 1–3 months · Not decided yet. | Urgency. |
| Message (optional) | Up to 2,000 chars. Hint "Product, collection, cities, anything we should know." | |
| Hidden "Website" field | Invisible honeypot. If a bot fills it, the server says OK and saves nothing. | Spam (D-29). |
| Turnstile check | Cloudflare "are you human" widget. If missing on submit: "Please complete the check above." | Spam (D-29). |
| "Send brief" button | Sends to the `submit-lead` edge function. Shows a spinner. | Forms post only to edge functions (D-29). |
| Success panel | "Thanks, we have your brief." + "We'll message you on WhatsApp within one working day…" + "Message us on WhatsApp" + "Back to home". | Confirmation. |
| Error line | Under the button + "Send it on WhatsApp" link. Texts: "Please check the form and try again." (bad data / too big), "We could not verify you are human. Please refresh the page and try again." (Turnstile), "Something went wrong. Please try again, or message us on WhatsApp." (other). The check widget resets. | Never a dead end. |

Server rules (edge function, D-29):
- Only from miracreators.online (or localhost) — other sites get an error.
- Body over 10 KB → "Please check the form and try again."
- Same email or same WhatsApp within 10 minutes → "success" shown, no new row (silent duplicate).
- UTM tags (`utm_source` …) and the page URL are saved for the admin.

Mobile (390px): intro on top, form card below, fields one per row, button full width.

---

## Creators apply

Route: `/creators/apply`.
Purpose: a creator applies. Creates a row in `creator_applications`. No login is made (D-33).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Full name | Required, 2–120. | Becomes the creator's legal name on accept. |
| City | Required, 2–80. | Sets the creator code city (e.g. LH). |
| Instagram | "@username". Accepts @name, a profile link, or name. 2–30 letters, numbers, "." or "_". Error: "Enter your Instagram username, e.g. @yourname". | Vetting. |
| TikTok (optional) | Same rules. | |
| One of the two | If both are empty: "Add your Instagram or TikTok username". | Need at least one account. |
| Followers dropdown | Choose one (disabled) · Under 5k · 5k – 10k · 10k – 50k · 50k – 100k · Over 100k. Error "Pick your follower range". | Tier. |
| "What do you post about?" chips | Lawn & pret · Formal & bridal · Skincare · Makeup · Fragrance · Lifestyle · Modest fashion · Other. Pick at least one ("Pick at least one"). | Niche (D-03). |
| WhatsApp number | Required, Pakistani mobile (same rule as brief). | |
| Email (optional) | Valid email if given. | |
| Anything else? (optional) | Up to 1,000 chars. | |
| Honeypot + Turnstile | Same as `/brief`. | Spam. |
| "Send application" | Sends to `submit-creator-application`. | |
| Success panel | "Thanks, we have your application." + "We review every profile and message you on WhatsApp if we have a campaign that fits." | |
| Error line | Same texts as `/brief`, link "Send it on WhatsApp". | |

Mobile (390px): one column, chips wrap, 44px tap targets.

---

## 404

Route: any unknown website path.
Shows "404 · Page not found · That page does not exist…" and "Back to home".
Inside the app (`/app/...`) a different page shows: "This page doesn't exist." + "Go home".

---

## Login

Route: `/login` (also `/login?next=/app/...`).
Purpose: email + password login (Rule 9, D-11). If already logged in, you are sent on to `next` or `/app`.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Email | Required, valid email. | Rule 9. |
| Password | Required ("Enter your password"). | |
| Error line | "Email or password is wrong." (wrong details, also for unconfirmed email — never says which). "Too many attempts. Wait a few minutes and try again." (429). "We couldn't reach the server. Check your connection and try again." (offline). Else "We couldn't log you in. Please try again." | Never reveals if an email exists (D-48). |
| "Log in" button | Logs in. Then the account check sends you to the right place (see below). | |
| "Forgot password?" link | Opens `/forgot-password`. | |
| "Create an account" link | Opens `/signup` (keeps `next`). | Self-signup (D-11). |

Where you land after login:
- Suspended → "Account suspended" screen.
- Temporary password (made by admin) → `/change-password`.
- Pending (self-signup not yet approved) → `/pending`.
- Active → `/app/admin`, `/app/brand` or `/app/creator`.
- A `next` link outside the site, or to `/login` / `/signup`, is ignored → `/app` (no open redirect).

Mobile (390px): one centred card.

---

## Signup

Route: `/signup`.
Purpose: self-signup. The account waits for admin approval (D-11).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "I'm a brand" / "I'm a creator" | Two cards; pick one. Error "Choose brand or creator". | Sets the role. Admin can't be picked. |
| Your name | 2–120. | |
| Email | Valid email. | |
| Password | 8–72 chars. Hint "At least 8 characters". | |
| "Create account" button | Creates the account. Status = pending → you go to `/pending`. | |
| Error line | "We couldn't create the account. Check your details, or try logging in." (never says the email exists), "Choose a stronger password.", rate limit and offline texts as on login. | D-48. |
| "Check your email" card | Only if email confirmation is switched on in Supabase: "If this address can be used, we've sent a link to confirm it." | |

---

## Pending

Route: `/pending` (logged-in, status pending).
Shows "Almost there · Your account is being reviewed. We'll message you on WhatsApp/email when it's ready." + "Log out".
Why: self-signup accounts see nothing until admin links them to a brand or creator (D-11, Rule 1).
Admin approves it in Settings → Pending accounts.

---

## Change password

Route: `/change-password`. Forced when the admin made the login (temp password).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Title | "Choose a new password · Replace your temporary password to continue." | D-11. |
| New password | 8–72. | |
| Repeat new password | Must match: "The passwords don't match". | |
| "Save password" | Saves. The database clears the "must change" flag; you go to your home. | D-27. |
| Error line | "Choose a password you haven't used here before." (same as temp), "Choose a stronger password.", else "We couldn't change the password. Log in again and retry." | |
| "Log out" | Leave without changing. | Shared phones. |

---

## Forgot password

Route: `/forgot-password`.
Two versions, chosen by `VITE_EMAIL_AUTH_ENABLED` (D-48). Today it is OFF.

OFF (today):
- "Forgot password · Message us on WhatsApp to reset your password."
- Button "Message us on WhatsApp" (prefilled "Hi Mira, I need to reset my password.").
- Admin then uses "Reset password" on the member / creator (see admin.md).

ON (after Resend SMTP):
- Email field + "Send reset link".
- Always the same answer: "If an account uses <email>, we've sent it a link… works once and expires in 1 hour." (D-48: no email check.)
- Error: "We couldn't send the email. Please try again."

---

## Reset password

Route: `/reset-password` (opened from the reset email).
- Flag OFF → redirects to `/forgot-password`.
- Link expired / used / opened without a link → "This link has expired · Reset links work once and only for 1 hour." + "Send a new link".
- Valid link → "Choose a new password" form → saves → `/app`.

---

## Suspended

Shown instead of any app page when the account status is "suspended".
"Account suspended · Your account has been suspended. Message us if you think this is a mistake." + "Log out".
How an account gets suspended: admin presses "Reject" on a pending signup, "Suspend" on a brand member or creator login, or removes a member from their last brand. Access stops at once, even on a device already signed in.

## Account error

Shown if the profile can't load: "Something went wrong · We couldn't load your account." + "Try again" + "Log out".

---

## Public media kit

Route: `/kit/:token` (no login, never indexed).
Purpose: a creator's own shareable page (D-40).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Mira logo | Top of page. | |
| "Media kit" + name | The name the creator typed, or "Creator". Never the creator code. | D-40: no code on public pages. |
| Headline | The creator's one line, if any. | |
| Stat tiles | Followers, Engagement, Women in audience, Tier — only the ones switched on. | Creator controls it. |
| Detail rows | City, Niches, Content, Platforms, Top cities — only those switched on. | |
| Contact line | Only if the creator typed one. | |
| Footer | "Brands book creators through Mira Creators." | Keeps bookings with Mira (D-06). |
| Not available | "This media kit link is not available. It may have been turned off or replaced." | Link off or replaced ("New link"). |
| Error | "Could not load this media kit. Check your connection and try again." | |

Never shown: creator code, campaigns, brands, ids, private data.
Page title is always "Creator media kit · Mira Creators" (no name in the tab or link preview).

---

## Offline

If an app page can't load and there is no network, the service worker shows "You're offline · Check your internet connection, then try again." (D-47).
Website pages are never cached: offline they show this page too.
