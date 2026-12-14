# E2E report

Run: `f1214a` · 2026-12-14 17:50 UTC

| Viewport | Passed | Failed | Skipped |
|---|---|---|---|
| desktop | 158 | 2 | 12 |
| mobile | 160 | 1 | 11 |
| **all** | **318** | **3** | **23** |

## Notes on this run

Full suite once for both viewports under run id `f1214a` (first pass: 309 passed / 12 failed / 23 skipped). The failed steps were then re-run on the same id with `E2E_RESUME=1` after the fixes below.

**Fixed since the last report (`m035750, r020552`):**
1. Media kit share link: saved with update-then-insert (no upsert, so `creator_id` is never in the UPDATE). The public /kit page also hung on load for logged-out visitors because `SessionProvider` cleared the query cache on the first "no session"; it now clears only when a session ends.
2. New project wizard: Next never submits (keyed buttons; the form's submit goes to the next step until the last step). "Show to brand" stays off unless switched on.
3. Add creators keeps picks across searches and pages.
4. Toasts after Accept / Decline and after "Request changes" / Approve (`mutateAsync`, so they show after the card unmounts).
5. Brand Approved tab: "Your feedback" kept on approve (`0019`). The status badge says "Approved" / "Waiting for you" / "Live".
6. A task moves to Done once every deliverable is live; the payout exists (`0019`, `0019b`, `0019c`).
7. Admin sees original attachment names (admin-only `message_file_names`). Brands and creators still get "Document N" / "Image N", and brands get "Preview vN" / "Final vN". SQL test `0019_e2e_fixes` checks that brand RPCs never return original names.
8. Sending offline: shows "Couldn't send…" and the text stays in the box.

Mobile test-only fixes: visible-row lookup that loads more pages (`findRow`; A13, B11, D1). B11 checks this invoice instead of "No unpaid invoices.". C6 opens its own invoice. C4 goes back instead of clicking through the full-screen thread. E7 no longer depends on E5. Also A5, A7 and A12 selectors.

**Remaining failures:**
- A7 (both viewports): re-run artifact. In the full pass the step failed only on a duplicate "New invites" text (test fixed: it now uses the heading). By the re-run, the invite had already been accepted later in the same pass, so the step cannot be repeated on this run id. It will pass on the next fresh run id.
- D2 (desktop, intermittent): known app finding, not in this fix list. A double-click on "Issue invoice" shows an error toast; there is still only one invoice.

## Failures

### desktop · A · A7 creator A home: New invites with fee and deliverables
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText(/1 reel/).visible().first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/desktop/a-15-a7-creator-a-home-new-invites-with-fee-and-deliverables.png`
- Likely cause: _to review_

### desktop · D · D2 double-click Issue invoice shows no error to the admin
- What happened: An error toast appeared after the double-click (the second admin_issue_invoice call got 'only drafts can be issued'); still only one invoice was issued
- Screenshot: `—`
- Likely cause: The Issue invoice button stays enabled until the first RPC returns, so a double-click sends two calls; the DB refuses the second (no duplicate), but the admin sees an error toast.

### mobile · A · A7 creator A home: New invites with fee and deliverables
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText(/1 reel/).visible().first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/a-15-a7-creator-a-home-new-invites-with-fee-and-deliverables.png`
- Likely cause: _to review_

## All steps

### desktop

| Flow | Step | Result | Note |
|---|---|---|---|
| A | A1 apply form shows all fields | ✅ passed |  |
| A | A2 add creator A (Lahore): Visible to brands + Private cards | ✅ passed |  |
| A | A2 list shows vetted tick and ER | ✅ passed |  |
| A | A2 private card filled after save | ✅ passed |  |
| A | A2 rate card for A (Reel 50,000) | ✅ passed |  |
| A | A2 add creators B, C (Lahore) and K (Karachi) | ✅ passed |  |
| A | A3 create login for A (close-without-copy warning) | ✅ passed |  |
| A | A3 create logins for B and K | ✅ passed |  |
| A | A4 temp login is forced to /change-password, also from /app/creator/tasks | ✅ passed |  |
| A | A4 change password → My work, Hi <first name> | ✅ passed |  |
| A | A4 first login for creator B | ✅ passed |  |
| A | A4 first login for creator K | ✅ passed |  |
| A | A5 profile: phone saved, rates shown read-only | ✅ passed |  |
| A | A5 media kit: brands see the code and a follower range | ✅ passed |  |
| A | A5 private payout details (JazzCash) → Home shows ••• 4567 | ✅ passed |  |
| B | B2 admin adds a lead (New lead, WhatsApp) | ✅ passed |  |
| B | B2 lead: Contacted + follow-up + notes → Lead saved | ✅ passed |  |
| B | B2 convert to brand (+ Set brand active) | ✅ passed |  |
| B | B2 brand profile: industry, city, Active, logo | ✅ passed |  |
| B | B3 add brand member (Owner) + temp password | ✅ passed |  |
| B | B3 brand first login → Hi, nothing waiting | ✅ passed |  |
| B | B4 brand services: none active, locked cards, no prices | ✅ passed |  |
| B | B4 admin edits Social media teaser | ✅ passed |  |
| B | B4 brand: teaser card first, Request a quote → requested | ✅ passed |  |
| B | B4 admin: new lead with source Locked service | ✅ passed |  |
| B | B5 admin activates Influencer marketing | ✅ passed |  |
| B | B5 new project wizard: Details → Next opens the Brief step | ✅ passed |  |
| B | B5 Overview: Visible to brand on, status Active | ✅ passed |  |
| B | B5 stage bar → Shortlist → Move | ✅ passed |  |
| B | B5 brand sees the project: home + campaign page | ✅ passed |  |
| A | A6 pick A, B, C (one search each) → Add 3 adds all three | ✅ passed |  |
| A | A6 add any missing creator one by one → all 3 Suggested | ✅ passed |  |
| A | A6 terms for A: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 terms for B: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 terms for C: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 sample image for A (watermarked) | ✅ passed |  |
| A | A6 share shortlist → 3 shared with the brand | ✅ passed |  |
| B | B6 brand bell: 3 creators need your approval; Approvals badge | ✅ passed |  |
| B | B6 shortlist cards show codes only (no name/handle/contact) | ✅ passed |  |
| B | B6 sample image URL is a signed storage path without names | ✅ passed |  |
| B | B7 approve A and B, pass C, undo, pass again | ✅ passed |  |
| B | B7 network: shortlist responses carry no creator identity | ✅ passed |  |
| B | B7 admin: statuses Brand approved / passed; Money card | ✅ passed |  |
| A | A6 admin: Invite approved (2) → 2 invited | ✅ passed |  |
| A | A7 creator bell: New campaign invite | ✅ passed |  |
| A | A7 creator B declines (confirm dialog) | ✅ passed |  |
| A | A7 creator A accepts → moves to Your campaigns (Accepted) | ✅ passed |  |
| A | A7 accept shows 'Accepted. Mira will send the agreement.' | ✅ passed |  |
| A | A7 creator sees no Mira fee, budget or brand staff | ✅ passed |  |
| A | A7 brand sees Confirmed / Not available; admin gets answers | ✅ passed |  |
| A | A8 contract: future date refused | ✅ passed |  |
| A | A8 contract today → 1 deliverable created | ✅ passed |  |
| A | A8 creator task: post date, fee, promo code, checklist, brief | ✅ passed |  |
| A | A8 admin → Drafting; brand sees Making content | ✅ passed |  |
| A | A9 Drive folder link refused | ✅ passed |  |
| D | D3 creator: Dropbox link → Paste a Google Drive link | ✅ passed |  |
| D | D3 creator: 12 MB JPG → over 10 MB | ✅ passed |  |
| D | D3 creator: MP4 renamed to .png → refused | ✅ passed |  |
| A | A9 Drive file link → Draft sent to Mira, With Mira | ✅ passed |  |
| A | A9 image draft (JPG) → Your versions · 2 | ✅ passed |  |
| A | A9 admin: bell Draft submitted, CC status Draft submitted | ✅ passed |  |
| A | A10 admin feedback for the creator + Changes requested | ✅ passed |  |
| A | A10 creator: Changes needed + Feedback from Mira, upload v3 | ✅ passed |  |
| A | A11 admin adds Mira Drive preview and sends to brand | ✅ passed |  |
| B | B8 brand Drafts: Preview v3 label, no original file name | ✅ passed |  |
| B | B8 request changes: empty refused, text → Sent to the Mira team | ✅ passed |  |
| B | B8 request changes shows 'Sent to the Mira team' | ✅ passed |  |
| B | B8 admin: brand feedback shown; creator not told yet | ✅ passed |  |
| B | B8 admin sends v4; brand approves | ✅ passed |  |
| B | B8 Approved tab shows 'Your feedback' | ✅ passed |  |
| A | A11 creator: Approved · post it + Add post link | ✅ passed |  |
| A | A12 non-social link refused | ✅ passed |  |
| A | A12 Instagram reel link → Live, task moves to Done | ✅ passed |  |
| A | A12 admin payouts: To pay shows A · PKR 50,000 once | ✅ passed |  |
| A | A12 D-18 warning: Mark paid before the brand paid 50% warns but allows | ✅ passed |  |
| A | A12 brand: campaign shows Live; library has View the live post | ✅ passed |  |
| B | B9 admin creates report, fills from project, adds a row | ✅ passed |  |
| B | B9 publish report (PDF made) | ✅ passed |  |
| B | B9 brand report: KPIs, codes only, PDF metadata neutral | ✅ passed |  |
| B | B10 admin: new invoice, line per creator, Mira fee 20,000 min | ✅ passed |  |
| B | B10 issue invoice → Issued MIRA-…, locked, PDF | ✅ passed |  |
| B | B10 brand invoice: separate Creator fees / Mira fee, codes only | ✅ passed |  |
| B | B11 record 50% payment → Part paid (brand sees it) | ✅ passed |  |
| B | B11 record the rest → Paid | ✅ passed |  |
| A | A13 Mark paid: Send to · Mira only shows JazzCash; paid | ✅ passed |  |
| A | A13 creator: bell Payment sent; Payments shows Paid · JazzCash | ✅ passed |  |
| B | B12 activate Social media → lead Won; brand sees it Active | ✅ passed |  |
| C | C1 Today: New for you + Overdue and due | ✅ passed |  |
| C | C1 make due items: lead follow-up today, invoice due yesterday, payout due today | ✅ passed |  |
| C | C1 Today shows follow-ups, overdue invoices and payouts due with links | ✅ passed |  |
| C | C2 admin opens brand thread from brand drawer, sends a message with a PDF | ✅ passed |  |
| C | C2 inbox search finds the brand thread; filters Brands / Creators / Unread | ✅ passed |  |
| C | C2 brand sees the message (Mira team thread) | ✅ passed |  |
| C | C3 brand message with contact details is masked for the brand | ✅ passed |  |
| C | C3 admin sees Masked · view original → original text | ✅ passed |  |
| C | C4 bell: clicking an E2E notification opens it and marks it read | ✅ passed |  |
| C | C5 leads filters change the list (status / source / service) | ✅ passed |  |
| C | C5 move a lead New → Contacted → Demo booked → Proposal sent → Lost | ✅ passed |  |
| C | C6 fee rules: 1,00,000 → Mira 20,000, total 1,20,000; 60,000 → 20,000 min | ✅ passed |  |
| C | C6 remove a creator-fee line → totals drop (60,000 → Mira fee 20,000 min, total 80,000) | ✅ passed |  |
| C | C6 override without reason refused; with reason saved | ✅ passed |  |
| C | C6 discount larger than total refused | ✅ passed |  |
| C | C6 remove a line and add another straight away → totals match the lines | ✅ passed |  |
| C | C6 issued invoice with a payment: Void disabled (void its payments first) | ✅ passed |  |
| D | D1 brand opening /app/admin and /app/creator/tasks → back to /app/brand | ✅ passed |  |
| D | D1 creator opening /app/brand/approvals and /app/admin/money → /app/creator | ✅ passed |  |
| D | D1 logged out /app/brand/invoices → /login?next=…, then lands there | ✅ passed |  |
| D | D1 /login?next=https://evil.com is ignored | ✅ passed |  |
| D | D1 /app/brand/nope → in-app not found with menus | ✅ passed |  |
| D | D1 /signup as a new brand person → /pending; /app/... also /pending | ✅ passed |  |
| D | D1 approve pending signup without a brand → Pick the brand… | ✅ passed |  |
| D | D1 reject pending account (confirm) → that person sees Account suspended | ✅ passed |  |
| D | D1 suspend a logged-in creator → next tap shows Account suspended; reactivate | ✅ passed |  |
| D | D2 same locked service requested twice (stale tab) → Already requested | ✅ passed |  |
| D | D2 double-click Issue invoice / Record payment → one invoice, one payment | ✅ passed |  |
| D | D3 /brief WhatsApp 12345 / +44 → Pakistani number message | ✅ passed |  |
| D | D3 admin Add file with http:// Drive link → Drive error; renamed MP4 refused | ✅ passed |  |
| D | D3 brand logo 3 MB → Logo must be under 2 MB. | ✅ passed |  |
| D | D3 report CSV over 2 MB / .xlsx → refused | ✅ passed |  |
| D | D4 creator contact details are masked | ✅ passed |  |
| D | D4 4,001 characters → too long | ✅ passed |  |
| D | D4 6 files → Up to 5 files per message. | ✅ passed |  |
| D | D4 renamed MP4 as a message attachment → refused | ✅ passed |  |
| D | D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name | ✅ passed |  |
| D | D4 21 messages in one minute → too fast, text stays | ✅ passed |  |
| D | D5 brand notifications use codes only | ✅ passed |  |
| D | D5 guessed /kit/<token> → not found | ✅ passed |  |
| D | D5 brand messages: no way to pick or message a creator | ✅ passed |  |
| D | D6 creator network on Tasks/Invites: no budget, agency fee, internal notes | ✅ passed |  |
| D | D7 issued invoice: no line editing, no Save | ✅ passed |  |
| D | D8 brand logs out on a shared device; Back shows no invoice data | ✅ passed |  |
| D | D8 creator logs in on the same device: no brand data | ✅ passed |  |
| D | D10 send a message offline → Couldn't send…, text stays | ✅ passed |  |
| E | E0 give the test creators cities no real creator has | ✅ passed |  |
| E | E1 new announcement (text + link + image, All creators, city) → Save draft | ✅ passed |  |
| E | E1 draft: Lahore creator sees nothing, no notification | ✅ passed |  |
| E | E2 Publish → Lahore creator gets 'New announcement from Mira' | ✅ passed |  |
| E | E2 Karachi creator gets nothing | ✅ passed |  |
| E | E2 Copy for WhatsApp → text, empty line, link | ✅ passed |  |
| E | E3 creator: bell opens the post; home shows 'New announcement' | ✅ passed |  |
| E | E3 image loads; the served file has no EXIF/location data | ✅ passed |  |
| E | E3 reply 'call me 0300 1234567' → [hidden by Mira] | ✅ passed |  |
| E | E4 Karachi creator opens the post URL → no longer available | ✅ passed |  |
| E | E5 Replies: Lahore creator with unread; show original; reply | ✅ passed |  |
| E | E5 Seen by: Lahore creator A with a time; B under Not seen yet | ✅ passed |  |
| E | E6 second Lahore creator: empty private thread, no counts, no other replies | ✅ passed |  |
| E | E7 (creators only) admin replies to B → A sees only A's thread, B only B's | ✅ passed |  |
| E | E8 edit without 'Notify again' → no new notification | ✅ passed |  |
| E | E8 edit with 'Notify again' → 'Updated announcement from Mira' | ✅ passed |  |
| E | E9 Unpublish → gone from feed, home card and post page | ✅ passed |  |
| E | E9 'Hide after' in the past is refused on publish | ✅ passed |  |
| E | E10 suspended Karachi creator is not in the audience of a Karachi post | ✅ passed |  |
| E | E12 21 replies in a minute → too fast | ✅ passed |  |
| E | E unpublish this run's remaining test posts | ✅ passed |  |
| A | A5 new link → old link not found | ✅ passed |  |
| A | A12 task moves to Done | ✅ passed |  |
| C | C6 void the payment, then Void + new draft → old Void, new draft opens | ✅ passed |  |
| A | A5 share link on → /kit/<token> shows niche + stats, no code | ✅ passed |  |
| A | A1 send application (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| A | A1 admin bell: new creator application | ⏭️ skipped | no application row (submit blocked, option a) |
| A | A2 accept application as creator | ⏭️ skipped | no application row (submit blocked, option a); creators are made with Add creator instead |
| B | B1 brief form fills and sends (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| B | B1 admin bell: New lead | ⏭️ skipped | no website lead (submit blocked, option a); a manual lead is used instead |
| A | A7 creator A home: New invites with fee and deliverables | ❌ failed | see Failures |
| C | C4 Mark all read clears the count | ⏭️ skipped | not run: it would also mark the admin's real DEV notifications read (rule: touch only E2E rows) |
| C | C6 D-18 warning on Mark paid | ⏭️ skipped | checked in 2-campaign (step 'A12 D-18 warning') before the project's invoice exists |
| D | D2 /brief twice within 10 minutes → one lead | ⏭️ skipped | website submit blocked by design (option a: real Turnstile secret on DEV) |
| D | D2 double-click Issue invoice shows no error to the admin | ❌ failed | see Failures |
| D | D9 PWA install (Android / iPhone) and update banner | ⏭️ skipped | manual only: needs a phone and a deployed build with the service worker |
| D | D10 offline page for unloaded app/website pages | ⏭️ skipped | needs the production build + service worker (dev server has none; tests block service workers) |
| E | E7 post to Everyone; reply to a brand and a creator → each sees only their own thread | ⏭️ skipped | skipped: posting to 'Everyone' or 'All brands' would notify real brands and creators on DEV |
| E | E11 390px: reply composer stays at the bottom; long words wrap | ⏭️ skipped | mobile only (390px) |

### mobile

| Flow | Step | Result | Note |
|---|---|---|---|
| A | A1 apply form shows all fields | ✅ passed |  |
| A | A2 add creator A (Lahore): Visible to brands + Private cards | ✅ passed |  |
| A | A2 list shows vetted tick and ER | ✅ passed |  |
| A | A2 private card filled after save | ✅ passed |  |
| A | A2 rate card for A (Reel 50,000) | ✅ passed |  |
| A | A2 add creators B, C (Lahore) and K (Karachi) | ✅ passed |  |
| A | A3 create login for A (close-without-copy warning) | ✅ passed |  |
| A | A3 create logins for B and K | ✅ passed |  |
| A | A4 temp login is forced to /change-password, also from /app/creator/tasks | ✅ passed |  |
| A | A4 change password → My work, Hi <first name> | ✅ passed |  |
| A | A4 first login for creator B | ✅ passed |  |
| A | A4 first login for creator K | ✅ passed |  |
| A | A5 profile: phone saved, rates shown read-only | ✅ passed |  |
| A | A5 media kit: brands see the code and a follower range | ✅ passed |  |
| A | A5 private payout details (JazzCash) → Home shows ••• 4567 | ✅ passed |  |
| B | B2 admin adds a lead (New lead, WhatsApp) | ✅ passed |  |
| B | B2 lead: Contacted + follow-up + notes → Lead saved | ✅ passed |  |
| B | B2 convert to brand (+ Set brand active) | ✅ passed |  |
| B | B2 brand profile: industry, city, Active, logo | ✅ passed |  |
| B | B3 add brand member (Owner) + temp password | ✅ passed |  |
| B | B3 brand first login → Hi, nothing waiting | ✅ passed |  |
| B | B4 brand services: none active, locked cards, no prices | ✅ passed |  |
| B | B4 admin edits Social media teaser | ✅ passed |  |
| B | B4 brand: teaser card first, Request a quote → requested | ✅ passed |  |
| B | B4 admin: new lead with source Locked service | ✅ passed |  |
| B | B5 admin activates Influencer marketing | ✅ passed |  |
| B | B5 new project wizard: Details → Next opens the Brief step | ✅ passed |  |
| B | B5 Overview: Visible to brand on, status Active | ✅ passed |  |
| B | B5 stage bar → Shortlist → Move | ✅ passed |  |
| B | B5 brand sees the project: home + campaign page | ✅ passed |  |
| A | A6 pick A, B, C (one search each) → Add 3 adds all three | ✅ passed |  |
| A | A6 add any missing creator one by one → all 3 Suggested | ✅ passed |  |
| A | A6 terms for A: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 terms for B: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 terms for C: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 sample image for A (watermarked) | ✅ passed |  |
| A | A6 share shortlist → 3 shared with the brand | ✅ passed |  |
| B | B6 brand bell: 3 creators need your approval; Approvals badge | ✅ passed |  |
| B | B6 shortlist cards show codes only (no name/handle/contact) | ✅ passed |  |
| B | B6 sample image URL is a signed storage path without names | ✅ passed |  |
| B | B7 approve A and B, pass C, undo, pass again | ✅ passed |  |
| B | B7 network: shortlist responses carry no creator identity | ✅ passed |  |
| B | B7 admin: statuses Brand approved / passed; Money card | ✅ passed |  |
| A | A6 admin: Invite approved (2) → 2 invited | ✅ passed |  |
| A | A7 creator bell: New campaign invite | ✅ passed |  |
| A | A7 creator B declines (confirm dialog) | ✅ passed |  |
| A | A7 creator A accepts → moves to Your campaigns (Accepted) | ✅ passed |  |
| A | A7 accept shows 'Accepted. Mira will send the agreement.' | ✅ passed |  |
| A | A7 creator sees no Mira fee, budget or brand staff | ✅ passed |  |
| A | A7 brand sees Confirmed / Not available; admin gets answers | ✅ passed |  |
| A | A8 contract: future date refused | ✅ passed |  |
| A | A8 contract today → 1 deliverable created | ✅ passed |  |
| A | A8 creator task: post date, fee, promo code, checklist, brief | ✅ passed |  |
| A | A8 admin → Drafting; brand sees Making content | ✅ passed |  |
| A | A9 Drive folder link refused | ✅ passed |  |
| D | D3 creator: Dropbox link → Paste a Google Drive link | ✅ passed |  |
| D | D3 creator: 12 MB JPG → over 10 MB | ✅ passed |  |
| D | D3 creator: MP4 renamed to .png → refused | ✅ passed |  |
| A | A9 Drive file link → Draft sent to Mira, With Mira | ✅ passed |  |
| A | A9 image draft (JPG) → Your versions · 2 | ✅ passed |  |
| A | A9 admin: bell Draft submitted, CC status Draft submitted | ✅ passed |  |
| A | A10 admin feedback for the creator + Changes requested | ✅ passed |  |
| A | A10 creator: Changes needed + Feedback from Mira, upload v3 | ✅ passed |  |
| A | A11 admin adds Mira Drive preview and sends to brand | ✅ passed |  |
| B | B8 brand Drafts: Preview v3 label, no original file name | ✅ passed |  |
| B | B8 request changes: empty refused, text → Sent to the Mira team | ✅ passed |  |
| B | B8 request changes shows 'Sent to the Mira team' | ✅ passed |  |
| B | B8 admin: brand feedback shown; creator not told yet | ✅ passed |  |
| B | B8 admin sends v4; brand approves | ✅ passed |  |
| B | B8 Approved tab shows 'Your feedback' | ✅ passed |  |
| A | A11 creator: Approved · post it + Add post link | ✅ passed |  |
| A | A12 non-social link refused | ✅ passed |  |
| A | A12 Instagram reel link → Live, task moves to Done | ✅ passed |  |
| A | A12 admin payouts: To pay shows A · PKR 50,000 once | ✅ passed |  |
| A | A12 D-18 warning: Mark paid before the brand paid 50% warns but allows | ✅ passed |  |
| A | A12 brand: campaign shows Live; library has View the live post | ✅ passed |  |
| B | B9 admin creates report, fills from project, adds a row | ✅ passed |  |
| B | B9 publish report (PDF made) | ✅ passed |  |
| B | B9 brand report: KPIs, codes only, PDF metadata neutral | ✅ passed |  |
| B | B10 admin: new invoice, line per creator, Mira fee 20,000 min | ✅ passed |  |
| B | B10 issue invoice → Issued MIRA-…, locked, PDF | ✅ passed |  |
| B | B10 brand invoice: separate Creator fees / Mira fee, codes only | ✅ passed |  |
| B | B11 record 50% payment → Part paid (brand sees it) | ✅ passed |  |
| B | B11 record the rest → Paid | ✅ passed |  |
| A | A13 Mark paid: Send to · Mira only shows JazzCash; paid | ✅ passed |  |
| A | A13 creator: bell Payment sent; Payments shows Paid · JazzCash | ✅ passed |  |
| B | B12 activate Social media → lead Won; brand sees it Active | ✅ passed |  |
| C | C1 Today: New for you + Overdue and due | ✅ passed |  |
| C | C1 make due items: lead follow-up today, invoice due yesterday, payout due today | ✅ passed |  |
| C | C1 Today shows follow-ups, overdue invoices and payouts due with links | ✅ passed |  |
| C | C2 admin opens brand thread from brand drawer, sends a message with a PDF | ✅ passed |  |
| C | C2 inbox search finds the brand thread; filters Brands / Creators / Unread | ✅ passed |  |
| C | C2 brand sees the message (Mira team thread) | ✅ passed |  |
| C | C3 brand message with contact details is masked for the brand | ✅ passed |  |
| C | C3 admin sees Masked · view original → original text | ✅ passed |  |
| C | C5 leads filters change the list (status / source / service) | ✅ passed |  |
| C | C5 move a lead New → Contacted → Demo booked → Proposal sent → Lost | ✅ passed |  |
| C | C6 fee rules: 1,00,000 → Mira 20,000, total 1,20,000; 60,000 → 20,000 min | ✅ passed |  |
| C | C6 remove a creator-fee line → totals drop (60,000 → Mira fee 20,000 min, total 80,000) | ✅ passed |  |
| C | C6 override without reason refused; with reason saved | ✅ passed |  |
| C | C6 discount larger than total refused | ✅ passed |  |
| C | C6 remove a line and add another straight away → totals match the lines | ✅ passed |  |
| C | C6 issued invoice with a payment: Void disabled (void its payments first) | ✅ passed |  |
| D | D1 brand opening /app/admin and /app/creator/tasks → back to /app/brand | ✅ passed |  |
| D | D1 creator opening /app/brand/approvals and /app/admin/money → /app/creator | ✅ passed |  |
| D | D1 logged out /app/brand/invoices → /login?next=…, then lands there | ✅ passed |  |
| D | D1 /login?next=https://evil.com is ignored | ✅ passed |  |
| D | D1 /app/brand/nope → in-app not found with menus | ✅ passed |  |
| D | D1 /signup as a new brand person → /pending; /app/... also /pending | ✅ passed |  |
| D | D1 approve pending signup without a brand → Pick the brand… | ✅ passed |  |
| D | D1 reject pending account (confirm) → that person sees Account suspended | ✅ passed |  |
| D | D1 suspend a logged-in creator → next tap shows Account suspended; reactivate | ✅ passed |  |
| D | D2 same locked service requested twice (stale tab) → Already requested | ✅ passed |  |
| D | D2 double-click Issue invoice / Record payment → one invoice, one payment | ✅ passed |  |
| D | D2 double-click Issue invoice shows no error to the admin | ✅ passed |  |
| D | D3 /brief WhatsApp 12345 / +44 → Pakistani number message | ✅ passed |  |
| D | D3 admin Add file with http:// Drive link → Drive error; renamed MP4 refused | ✅ passed |  |
| D | D3 brand logo 3 MB → Logo must be under 2 MB. | ✅ passed |  |
| D | D3 report CSV over 2 MB / .xlsx → refused | ✅ passed |  |
| D | D4 creator contact details are masked | ✅ passed |  |
| D | D4 4,001 characters → too long | ✅ passed |  |
| D | D4 6 files → Up to 5 files per message. | ✅ passed |  |
| D | D4 renamed MP4 as a message attachment → refused | ✅ passed |  |
| D | D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name | ✅ passed |  |
| D | D4 21 messages in one minute → too fast, text stays | ✅ passed |  |
| D | D5 brand notifications use codes only | ✅ passed |  |
| D | D5 guessed /kit/<token> → not found | ✅ passed |  |
| D | D5 brand messages: no way to pick or message a creator | ✅ passed |  |
| D | D6 creator network on Tasks/Invites: no budget, agency fee, internal notes | ✅ passed |  |
| D | D7 issued invoice: no line editing, no Save | ✅ passed |  |
| D | D8 brand logs out on a shared device; Back shows no invoice data | ✅ passed |  |
| D | D8 creator logs in on the same device: no brand data | ✅ passed |  |
| D | D10 send a message offline → Couldn't send…, text stays | ✅ passed |  |
| E | E0 give the test creators cities no real creator has | ✅ passed |  |
| E | E1 new announcement (text + link + image, All creators, city) → Save draft | ✅ passed |  |
| E | E1 draft: Lahore creator sees nothing, no notification | ✅ passed |  |
| E | E2 Publish → Lahore creator gets 'New announcement from Mira' | ✅ passed |  |
| E | E2 Karachi creator gets nothing | ✅ passed |  |
| E | E2 Copy for WhatsApp → text, empty line, link | ✅ passed |  |
| E | E3 creator: bell opens the post; home shows 'New announcement' | ✅ passed |  |
| E | E3 image loads; the served file has no EXIF/location data | ✅ passed |  |
| E | E3 reply 'call me 0300 1234567' → [hidden by Mira] | ✅ passed |  |
| E | E4 Karachi creator opens the post URL → no longer available | ✅ passed |  |
| E | E5 Replies: Lahore creator with unread; show original; reply | ✅ passed |  |
| E | E5 Seen by: Lahore creator A with a time; B under Not seen yet | ✅ passed |  |
| E | E6 second Lahore creator: empty private thread, no counts, no other replies | ✅ passed |  |
| E | E7 (creators only) admin replies to B → A sees only A's thread, B only B's | ✅ passed |  |
| E | E8 edit without 'Notify again' → no new notification | ✅ passed |  |
| E | E8 edit with 'Notify again' → 'Updated announcement from Mira' | ✅ passed |  |
| E | E9 Unpublish → gone from feed, home card and post page | ✅ passed |  |
| E | E9 'Hide after' in the past is refused on publish | ✅ passed |  |
| E | E10 suspended Karachi creator is not in the audience of a Karachi post | ✅ passed |  |
| E | E11 390px: reply composer stays at the bottom; long words wrap | ✅ passed |  |
| E | E12 21 replies in a minute → too fast | ✅ passed |  |
| E | E unpublish this run's remaining test posts | ✅ passed |  |
| A | A5 new link → old link not found | ✅ passed |  |
| A | A12 task moves to Done | ✅ passed |  |
| C | C6 void the payment, then Void + new draft → old Void, new draft opens | ✅ passed |  |
| A | A5 share link on → /kit/<token> shows niche + stats, no code | ✅ passed |  |
| A | A1 send application (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| A | A1 admin bell: new creator application | ⏭️ skipped | no application row (submit blocked, option a) |
| A | A2 accept application as creator | ⏭️ skipped | no application row (submit blocked, option a); creators are made with Add creator instead |
| B | B1 brief form fills and sends (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| B | B1 admin bell: New lead | ⏭️ skipped | no website lead (submit blocked, option a); a manual lead is used instead |
| A | A7 creator A home: New invites with fee and deliverables | ❌ failed | see Failures |
| C | C4 bell: clicking an E2E notification opens it and marks it read | ✅ passed |  |
| C | C4 Mark all read clears the count | ⏭️ skipped | not run: it would also mark the admin's real DEV notifications read (rule: touch only E2E rows) |
| C | C6 D-18 warning on Mark paid | ⏭️ skipped | checked in 2-campaign (step 'A12 D-18 warning') before the project's invoice exists |
| D | D2 /brief twice within 10 minutes → one lead | ⏭️ skipped | website submit blocked by design (option a: real Turnstile secret on DEV) |
| D | D9 PWA install (Android / iPhone) and update banner | ⏭️ skipped | manual only: needs a phone and a deployed build with the service worker |
| D | D10 offline page for unloaded app/website pages | ⏭️ skipped | needs the production build + service worker (dev server has none; tests block service workers) |
| E | E7 post to Everyone; reply to a brand and a creator → each sees only their own thread | ⏭️ skipped | skipped: posting to 'Everyone' or 'All brands' would notify real brands and creators on DEV |
