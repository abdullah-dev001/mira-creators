# E2E report

Run: `m035750, r020552` · 2026-12-14 09:45 UTC

| Viewport | Passed | Failed | Skipped |
|---|---|---|---|
| mobile | 145 | 14 | 13 |
| desktop | 151 | 8 | 13 |
| **all** | **296** | **22** | **26** |

## App findings (what failed because of the app)

Each was seen on both viewports unless noted. Nothing in the app was changed in this run.

1. **Media kit share link cannot be turned on** (A5): saving gives 403 `permission denied for table media_kits`. `useSaveMediaKit` upserts, and the upsert writes `creator_id`, but migration 0009 grants UPDATE without that column.
2. **New project wizard skips the Brief step** (B5): Next on step 3 submits the form, so the project is saved with an empty brief and hidden from the brand. Cause: Next and "Create project" share one button slot without keys, so the click becomes a submit.
3. **Add creators drops earlier picks** (A6, mobile run; intermittent): picks made under an earlier search are lost. "Add 3" adds 1 (`chosen = loaded.filter(picked)`).
4. **No confirmation toast** after creator Accept invite (A7) and after brand "Send to Mira" on a change request (B8). The card unmounts optimistically, and an `onSuccess` passed to `mutate()` doesn't run once the component is gone.
5. **Brand Approved tab** (B8) shows no "Your feedback" block, and shows the raw status "Approved brand".
6. **Task never reaches Done** (A12): after the post link is saved the deliverable is Live, but the campaign creator stays "Draft submitted".
7. **Brand file names hidden from admin too** (D4): the messages trigger renames non-admin attachments to "Document N" before saving, so admin can't see "Ayesha-Khan-invoice.pdf" either, contrary to flows.md D4.
8. **Offline send gives no error** (D10): TanStack pauses the mutation while offline, so the message sits at "Sending…" with the box already cleared, instead of showing "Couldn't send…".
9. Intermittent, seen in dev runs but passed in the final run:
   - Invoice totals race when a line is removed and another added straight away (C6; `recalc_invoice` has no row lock).
   - Double-clicking "Issue invoice" shows an error toast ("only drafts can be issued"). There's still just one invoice.
10. Noise, not failing: the New invoice dialog queries `projects?brand_id=eq.none` before a brand is picked (400s).

**Privacy checks passed** on both viewports:
- Brands see creator codes only: approvals, library, report, invoice, notifications, messages. Brand network responses carry no name, handle, user id, phone or email. Sample and report URLs and the PDF metadata are neutral.
- Creators never see the Mira fee, budget, internal notes or brand staff.
- Announcement replies are private per user.
- Contact details are masked in messages and announcement replies.

**Not covered by design:**
- A1/B1 website form submits: DEV checks Turnstile with the real secret (option a).
- "Mark all read" and posts to Everyone/All brands: they would touch real DEV users.
- PWA install/update and the offline page (manual; needs the production build).

## Failures

### mobile · A · A5 share link on → /kit/<token> shows niche + stats, no code
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Share link is on') ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/a-19-a5-share-link-on-kit-token-shows-niche-stats-no-code.png`
- Likely cause: App bug: useSaveMediaKit upserts (ON CONFLICT DO UPDATE writes creator_id too), but 0009_portals grants UPDATE on media_kits without creator_id → 403 permission denied.

### mobile · B · B5 new project wizard: Details → Next opens the Brief step
- What happened: Clicking Next on step 3 (Details) created the project at once: no Brief step, no 'Show to brand' switch. The project was saved with an empty brief and hidden from the brand.
- Screenshot: `e2e/screenshots/mobile/b-34-b5-new-project-wizard-details-next-opens-the-brief-step.png`
- Likely cause: App bug (NewProjectDialog): the Next and Create project buttons share one DOM slot without keys. Next's async onClick sets the last step, the same <button> becomes type=submit before the click's default action runs, and the form submits. Give the two buttons different keys, or preventDefault in Next.

### mobile · A · A6 pick A, B, C (one search each) → Add 3 adds all three
- What happened: the button said Add 3 ⏎ expect(received).toBe(expected) // Object.is equality ⏎ Expected: "3 added as suggested" ⏎ Received: "1 added as suggested"
- Screenshot: `e2e/screenshots/mobile/a-01-a6-pick-a-b-c-one-search-each-add-3-adds-all-three.png`
- Likely cause: App bug (AddCreatorsDialog): submit adds only `loaded.filter(c => picked.includes(c.id))`, i.e. picks that are still in the current search results. Creators ticked under an earlier search are silently dropped while the button still counts them ("Add 3" → "1 added as suggested").

### mobile · D · D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Ayesha-Khan-invoice.pdf').visible().first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/d-22-d4-brand-attaches-ayesha-khan-invoice-pdf-brand-sees-document-1-admin-the-r.png`
- Likely cause: By design in the DB, not the UI: the messages trigger (0010b_message_clock.sql) replaces the file name with 'Document N' for every non-admin sender at write time, so the real name is never stored and admin cannot see it either. flows.md D4 expects admin to see the real name.

### mobile · D · D10 send a message offline → Couldn't send…, text stays
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Couldn\'t send. Check your connection and try again.') ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/d-33-d10-send-a-message-offline-couldn-t-send-text-stays.png`
- Likely cause: TanStack Query pauses mutations while the browser is offline (default networkMode 'online'), so the send never fails: the message sits at 'Sending…', the box is already cleared, and no error shows. It is sent later when the connection returns.

### mobile · E · E7 (creators only) admin replies to B → A sees only A's thread, B only B's
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('E2E-m035750-m admin reply to A').visible().first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/e-15-e7-creators-only-admin-replies-to-b-a-sees-only-a-s-thread-b-only-b-s.png`
- Likely cause: Test issue, not an app bug: in this mobile run the admin's reply to A (step E5) was shown optimistically, then the test left the page before it was saved. Fixed in the test afterwards (it now waits for the save); the post was already unpublished, so the step could not be re-run on mobile. E7 passed on desktop.

### mobile · A · A7 accept shows 'Accepted. Mira will send the agreement.'
- What happened: no confirmation toast after Accept ⏎ expect(received).toBe(expected) // Object.is equality ⏎ Expected: "yes" ⏎ Received: "no"
- Screenshot: `e2e/screenshots/mobile/a-19-a7-accept-shows-accepted-mira-will-send-the-agreement-.png`
- Likely cause: Likely app bug: the accepted invite leaves the list optimistically, the card unmounts, and TanStack Query does not run onSuccess passed to mutate() after unmount, so the toast never shows. Move the toast into useMutation's onSuccess.

### mobile · B · B8 request changes shows 'Sent to the Mira team'
- What happened: no confirmation toast after Send to Mira ⏎ expect(received).toBe(expected) // Object.is equality ⏎ Expected: "yes" ⏎ Received: "no"
- Screenshot: `e2e/screenshots/mobile/b-38-b8-request-changes-shows-sent-to-the-mira-team-.png`
- Likely cause: Likely app bug (same as A7 Accept): the draft card leaves the list optimistically and unmounts, so the onSuccess passed to mutate() (the toast) never runs.

### mobile · B · B8 Approved tab shows 'Your feedback'
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Your feedback').visible().first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/b-41-b8-approved-tab-shows-your-feedback-.png`
- Likely cause: The Approved card shows no 'Your feedback' block: the brand's earlier feedback is either cleared when Mira sends a new version or not rendered on approved items (flows.md B8 expects it). The card also shows the raw status 'Approved brand'.

### mobile · A · A12 task moves to Done
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByRole('heading', { name: /^Done/ }) ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/a-45-a12-task-moves-to-done.png`
- Likely cause: The deliverable is live ("1 of 1 live") but the campaign creator stays "Draft submitted": brand approval of the deliverable does not move the cc row to draft_approved, and creator_add_post_link only allows draft_approved → posted. So the task stays under Active.

### mobile · B · B11 record the rest → Paid
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('No unpaid invoices.') ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/mobile/b-56-b11-record-the-rest-paid.png`
- Likely cause: Test-order artifact, not an app bug: this step was re-run after D2 had already left a part-paid E2E invoice for the same brand, so 'No unpaid invoices.' could not appear. Passed on desktop.

### mobile · A · A13 Mark paid: Send to · Mira only shows JazzCash; paid
- What happened: locator.click: Timeout 25000ms exceeded. ⏎ Call log: ⏎   - waiting for locator('tr, li').filter({ hasText: 'LH-23' }).first().getByRole('button', { name: 'Mark paid' })
- Screenshot: `e2e/screenshots/mobile/a-57-a13-mark-paid-send-to-mira-only-shows-jazzcash-paid.png`
- Likely cause: Test not adapted to 390px: the payouts list is a card list on mobile and the row lookup did not reach the creator's 'Mark paid' button. Not checked on mobile; passed on desktop.

### mobile · C · C6 void the payment, then Void + new draft → old Void, new draft opens
- What happened: locator.click: Timeout 25000ms exceeded. ⏎ Call log: ⏎   - waiting for getByRole('dialog', { name: 'Invoice' }).getByRole('listitem').filter({ hasText: /PKR 1,000/ }).getByRole('button', { name: 'Void' })
- Screenshot: `e2e/screenshots/mobile/c-19-c6-void-the-payment-then-void-new-draft-old-void-new-draft-opens.png`
- Likely cause: Test not adapted to 390px: the invoice drawer's payment list differs on mobile and the payment's Void button was not found. Not checked on mobile; passed on desktop.

### mobile · D · D1 reject pending account (confirm) → that person sees Account suspended
- What happened: locator.click: Timeout 25000ms exceeded. ⏎ Call log: ⏎   - waiting for locator('tr, li').filter({ hasText: 'e2e-m035750m-signup1@mira.dev' }).visible().getByRole('button', { name: 'Reject', exact: true })
- Screenshot: `e2e/screenshots/mobile/d-08-d1-reject-pending-account-confirm-that-person-sees-account-suspended.png`
- Likely cause: Test not adapted to 390px: the pending-accounts list did not show this run's signup card where the test looked (list order/paging on mobile). Not checked on mobile; passed on desktop.

### desktop · A · A5 share link on → /kit/<token> shows niche + stats, no code
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Share link is on') ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/desktop/a-19-a5-share-link-on-kit-token-shows-niche-stats-no-code.png`
- Likely cause: App bug: useSaveMediaKit upserts (ON CONFLICT DO UPDATE writes creator_id too), but 0009_portals grants UPDATE on media_kits without creator_id → 403 permission denied.

### desktop · B · B5 new project wizard: Details → Next opens the Brief step
- What happened: Clicking Next on step 3 (Details) created the project at once: no Brief step, no 'Show to brand' switch. The project was saved with an empty brief and hidden from the brand.
- Screenshot: `e2e/screenshots/desktop/b-34-b5-new-project-wizard-details-next-opens-the-brief-step.png`
- Likely cause: App bug (NewProjectDialog): the Next and Create project buttons share one DOM slot without keys. Next's async onClick sets the last step, the same <button> becomes type=submit before the click's default action runs, and the form submits. Give the two buttons different keys, or preventDefault in Next.

### desktop · A · A7 accept shows 'Accepted. Mira will send the agreement.'
- What happened: no confirmation toast after Accept ⏎ expect(received).toBe(expected) // Object.is equality ⏎ Expected: "yes" ⏎ Received: "no"
- Screenshot: `e2e/screenshots/desktop/a-19-a7-accept-shows-accepted-mira-will-send-the-agreement-.png`
- Likely cause: Likely app bug: the accepted invite leaves the list optimistically, the card unmounts, and TanStack Query does not run onSuccess passed to mutate() after unmount, so the toast never shows. Move the toast into useMutation's onSuccess.

### desktop · B · B8 request changes shows 'Sent to the Mira team'
- What happened: no confirmation toast after Send to Mira ⏎ expect(received).toBe(expected) // Object.is equality ⏎ Expected: "yes" ⏎ Received: "no"
- Screenshot: `e2e/screenshots/desktop/b-38-b8-request-changes-shows-sent-to-the-mira-team-.png`
- Likely cause: Likely app bug (same as A7 Accept): the draft card leaves the list optimistically and unmounts, so the onSuccess passed to mutate() (the toast) never runs.

### desktop · B · B8 Approved tab shows 'Your feedback'
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Your feedback').first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/desktop/b-41-b8-approved-tab-shows-your-feedback-.png`
- Likely cause: The Approved card shows no 'Your feedback' block: the brand's earlier feedback is either cleared when Mira sends a new version or not rendered on approved items (flows.md B8 expects it). The card also shows the raw status 'Approved brand'.

### desktop · A · A12 task moves to Done
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByRole('heading', { name: /^Done/ }) ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/desktop/a-45-a12-task-moves-to-done.png`
- Likely cause: The deliverable is live ("1 of 1 live") but the campaign creator stays "Draft submitted": brand approval of the deliverable does not move the cc row to draft_approved, and creator_add_post_link only allows draft_approved → posted. So the task stays under Active.

### desktop · D · D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Ayesha-Khan-invoice.pdf').first() ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/desktop/d-22-d4-brand-attaches-ayesha-khan-invoice-pdf-brand-sees-document-1-admin-the-r.png`
- Likely cause: By design in the DB, not the UI: the messages trigger (0010b_message_clock.sql) replaces the file name with 'Document N' for every non-admin sender at write time, so the real name is never stored and admin cannot see it either. flows.md D4 expects admin to see the real name.

### desktop · D · D10 send a message offline → Couldn't send…, text stays
- What happened: expect(locator).toBeVisible() failed ⏎ Locator: getByText('Couldn\'t send. Check your connection and try again.') ⏎ Expected: visible ⏎ Timeout: 25000ms
- Screenshot: `e2e/screenshots/desktop/d-33-d10-send-a-message-offline-couldn-t-send-text-stays.png`
- Likely cause: TanStack Query pauses mutations while the browser is offline (default networkMode 'online'), so the send never fails: the message sits at 'Sending…', the box is already cleared, and no error shows. It is sent later when the connection returns.

## All steps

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
| A | A5 share link on → /kit/<token> shows niche + stats, no code | ❌ failed | see Failures |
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
| B | B5 new project wizard: Details → Next opens the Brief step | ❌ failed | see Failures |
| B | B5 Overview: Visible to brand on, status Active | ✅ passed |  |
| B | B5 stage bar → Shortlist → Move | ✅ passed |  |
| B | B5 brand sees the project: home + campaign page | ✅ passed |  |
| A | A6 pick A, B, C (one search each) → Add 3 adds all three | ❌ failed | see Failures |
| A | A6 add any missing creator one by one → all 3 Suggested | ✅ passed |  |
| A | A6 terms for A: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 terms for B: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 terms for C: fee 50,000, post by, 1 reel, brief | ✅ passed |  |
| A | A6 sample image for A (watermarked) | ✅ passed |  |
| A | A6 share shortlist → 3 shared with the brand | ✅ passed |  |
| B | B6 brand bell: 3 creators need your approval; Approvals badge | ✅ passed |  |
| B | B6 sample image URL is a signed storage path without names | ✅ passed |  |
| B | B12 activate Social media → lead Won; brand sees it Active | ✅ passed |  |
| C | C1 Today: New for you + Overdue and due | ✅ passed |  |
| C | C1 make due items: lead follow-up today, invoice due yesterday, payout due today | ✅ passed |  |
| C | C1 Today shows follow-ups, overdue invoices and payouts due with links | ✅ passed |  |
| C | C2 inbox search finds the brand thread; filters Brands / Creators / Unread | ✅ passed |  |
| C | C3 brand message with contact details is masked for the brand | ✅ passed |  |
| C | C3 admin sees Masked · view original → original text | ✅ passed |  |
| C | C5 leads filters change the list (status / source / service) | ✅ passed |  |
| C | C5 move a lead New → Contacted → Demo booked → Proposal sent → Lost | ✅ passed |  |
| C | C6 fee rules: 1,00,000 → Mira 20,000, total 1,20,000; 60,000 → 20,000 min | ✅ passed |  |
| C | C6 remove a creator-fee line → totals drop (60,000 → Mira fee 20,000 min, total 80,000) | ✅ passed |  |
| C | C6 override without reason refused; with reason saved | ✅ passed |  |
| C | C6 discount larger than total refused | ✅ passed |  |
| C | C6 issued invoice with a payment: Void disabled (void its payments first) | ✅ passed |  |
| D | D1 brand opening /app/admin and /app/creator/tasks → back to /app/brand | ✅ passed |  |
| D | D1 creator opening /app/brand/approvals and /app/admin/money → /app/creator | ✅ passed |  |
| D | D1 logged out /app/brand/invoices → /login?next=…, then lands there | ✅ passed |  |
| D | D1 /login?next=https://evil.com is ignored | ✅ passed |  |
| D | D1 /app/brand/nope → in-app not found with menus | ✅ passed |  |
| D | D1 /signup as a new brand person → /pending; /app/... also /pending | ✅ passed |  |
| D | D1 approve pending signup without a brand → Pick the brand… | ✅ passed |  |
| D | D1 suspend a logged-in creator → next tap shows Account suspended; reactivate | ✅ passed |  |
| D | D2 same locked service requested twice (stale tab) → Already requested | ✅ passed |  |
| D | D2 double-click Issue invoice / Record payment → one invoice, one payment | ✅ passed |  |
| D | D2 double-click Issue invoice shows no error to the admin | ✅ passed |  |
| D | D3 /brief WhatsApp 12345 / +44 → Pakistani number message | ✅ passed |  |
| D | D3 brand logo 3 MB → Logo must be under 2 MB. | ✅ passed |  |
| D | D3 report CSV over 2 MB / .xlsx → refused | ✅ passed |  |
| D | D4 creator contact details are masked | ✅ passed |  |
| D | D4 4,001 characters → too long | ✅ passed |  |
| D | D4 6 files → Up to 5 files per message. | ✅ passed |  |
| D | D4 renamed MP4 as a message attachment → refused | ✅ passed |  |
| D | D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name | ❌ failed | see Failures |
| D | D4 21 messages in one minute → too fast, text stays | ✅ passed |  |
| D | D5 brand notifications use codes only | ✅ passed |  |
| D | D5 guessed /kit/<token> → not found | ✅ passed |  |
| D | D5 brand messages: no way to pick or message a creator | ✅ passed |  |
| D | D6 creator network on Tasks/Invites: no budget, agency fee, internal notes | ✅ passed |  |
| D | D10 send a message offline → Couldn't send…, text stays | ❌ failed | see Failures |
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
| E | E7 (creators only) admin replies to B → A sees only A's thread, B only B's | ❌ failed | see Failures |
| E | E8 edit without 'Notify again' → no new notification | ✅ passed |  |
| E | E8 edit with 'Notify again' → 'Updated announcement from Mira' | ✅ passed |  |
| E | E9 Unpublish → gone from feed, home card and post page | ✅ passed |  |
| E | E9 'Hide after' in the past is refused on publish | ✅ passed |  |
| E | E10 suspended Karachi creator is not in the audience of a Karachi post | ✅ passed |  |
| E | E11 390px: reply composer stays at the bottom; long words wrap | ✅ passed |  |
| E | E12 21 replies in a minute → too fast | ✅ passed |  |
| E | E unpublish this run's remaining test posts | ✅ passed |  |
| B | B7 approve A and B, pass C, undo, pass again | ✅ passed |  |
| B | B7 network: shortlist responses carry no creator identity | ✅ passed |  |
| B | B7 admin: statuses Brand approved / passed; Money card | ✅ passed |  |
| A | A6 admin: Invite approved (2) → 2 invited | ✅ passed |  |
| A | A7 creator A home: New invites with fee and deliverables | ✅ passed |  |
| A | A7 creator bell: New campaign invite | ✅ passed |  |
| A | A7 creator B declines (confirm dialog) | ✅ passed |  |
| A | A7 creator A accepts → moves to Your campaigns (Accepted) | ✅ passed |  |
| A | A7 accept shows 'Accepted. Mira will send the agreement.' | ❌ failed | see Failures |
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
| B | B8 request changes shows 'Sent to the Mira team' | ❌ failed | see Failures |
| B | B8 admin: brand feedback shown; creator not told yet | ✅ passed |  |
| B | B8 admin sends v4; brand approves | ✅ passed |  |
| B | B8 Approved tab shows 'Your feedback' | ❌ failed | see Failures |
| A | A11 creator: Approved · post it + Add post link | ✅ passed |  |
| A | A12 non-social link refused | ✅ passed |  |
| A | A12 Instagram reel link → Live, task moves to Done | ✅ passed |  |
| A | A12 task moves to Done | ❌ failed | see Failures |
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
| B | B11 record the rest → Paid | ❌ failed | see Failures |
| C | C2 admin opens brand thread from brand drawer, sends a message with a PDF | ✅ passed |  |
| C | C2 brand sees the message (Mira team thread) | ✅ passed |  |
| C | C4 bell: clicking an E2E notification opens it and marks it read | ✅ passed |  |
| C | C6 remove a line and add another straight away → totals match the lines | ✅ passed |  |
| D | D3 admin Add file with http:// Drive link → Drive error; renamed MP4 refused | ✅ passed |  |
| D | D7 issued invoice: no line editing, no Save | ✅ passed |  |
| A | A1 send application (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| A | A1 admin bell: new creator application | ⏭️ skipped | no application row (submit blocked, option a) |
| A | A2 accept application as creator | ⏭️ skipped | no application row (submit blocked, option a); creators are made with Add creator instead |
| A | A5 new link → old link not found | ⏭️ skipped | needs kit_url from an earlier step |
| B | B1 brief form fills and sends (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| B | B1 admin bell: New lead | ⏭️ skipped | no website lead (submit blocked, option a); a manual lead is used instead |
| B | B6 shortlist cards show codes only (no name/handle/contact) | ✅ passed |  |
| A | A13 Mark paid: Send to · Mira only shows JazzCash; paid | ❌ failed | see Failures |
| A | A13 creator: bell Payment sent; Payments shows Paid · JazzCash | ⏭️ skipped | needs payout_paid from an earlier step |
| C | C4 Mark all read clears the count | ⏭️ skipped | not run: it would also mark the admin's real DEV notifications read (rule: touch only E2E rows) |
| C | C6 void the payment, then Void + new draft → old Void, new draft opens | ❌ failed | see Failures |
| C | C6 D-18 warning on Mark paid | ⏭️ skipped | checked in 2-campaign (step 'A12 D-18 warning') before the project's invoice exists |
| D | D1 reject pending account (confirm) → that person sees Account suspended | ❌ failed | see Failures |
| D | D2 /brief twice within 10 minutes → one lead | ⏭️ skipped | website submit blocked by design (option a: real Turnstile secret on DEV) |
| D | D8 brand logs out on a shared device; Back shows no invoice data | ✅ passed |  |
| D | D8 creator logs in on the same device: no brand data | ✅ passed |  |
| D | D9 PWA install (Android / iPhone) and update banner | ⏭️ skipped | manual only: needs a phone and a deployed build with the service worker |
| D | D10 offline page for unloaded app/website pages | ⏭️ skipped | needs the production build + service worker (dev server has none; tests block service workers) |
| E | E7 post to Everyone; reply to a brand and a creator → each sees only their own thread | ⏭️ skipped | skipped: posting to 'Everyone' or 'All brands' would notify real brands and creators on DEV |

### desktop

| Flow | Step | Result | Note |
|---|---|---|---|
| A | A1 apply form shows all fields | ✅ passed |  |
| A | A1 send application (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| A | A1 admin bell: new creator application | ⏭️ skipped | no application row (submit blocked, option a) |
| A | A2 accept application as creator | ⏭️ skipped | no application row (submit blocked, option a); creators are made with Add creator instead |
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
| A | A5 share link on → /kit/<token> shows niche + stats, no code | ❌ failed | see Failures |
| A | A5 new link → old link not found | ⏭️ skipped | needs kit_url from an earlier step |
| B | B1 brief form fills and sends (Turnstile test key) | ⏭️ skipped | blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked. |
| B | B1 admin bell: New lead | ⏭️ skipped | no website lead (submit blocked, option a); a manual lead is used instead |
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
| B | B5 new project wizard: Details → Next opens the Brief step | ❌ failed | see Failures |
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
| A | A7 creator A home: New invites with fee and deliverables | ✅ passed |  |
| A | A7 creator bell: New campaign invite | ✅ passed |  |
| A | A7 creator B declines (confirm dialog) | ✅ passed |  |
| A | A7 creator A accepts → moves to Your campaigns (Accepted) | ✅ passed |  |
| A | A7 accept shows 'Accepted. Mira will send the agreement.' | ❌ failed | see Failures |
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
| B | B8 request changes shows 'Sent to the Mira team' | ❌ failed | see Failures |
| B | B8 admin: brand feedback shown; creator not told yet | ✅ passed |  |
| B | B8 admin sends v4; brand approves | ✅ passed |  |
| B | B8 Approved tab shows 'Your feedback' | ❌ failed | see Failures |
| A | A11 creator: Approved · post it + Add post link | ✅ passed |  |
| A | A12 non-social link refused | ✅ passed |  |
| A | A12 Instagram reel link → Live, task moves to Done | ✅ passed |  |
| A | A12 task moves to Done | ❌ failed | see Failures |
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
| C | C6 void the payment, then Void + new draft → old Void, new draft opens | ✅ passed |  |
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
| D | D2 /brief twice within 10 minutes → one lead | ⏭️ skipped | website submit blocked by design (option a: real Turnstile secret on DEV) |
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
| D | D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name | ❌ failed | see Failures |
| D | D4 21 messages in one minute → too fast, text stays | ✅ passed |  |
| D | D5 brand notifications use codes only | ✅ passed |  |
| D | D5 guessed /kit/<token> → not found | ✅ passed |  |
| D | D5 brand messages: no way to pick or message a creator | ✅ passed |  |
| D | D6 creator network on Tasks/Invites: no budget, agency fee, internal notes | ✅ passed |  |
| D | D7 issued invoice: no line editing, no Save | ✅ passed |  |
| D | D8 brand logs out on a shared device; Back shows no invoice data | ✅ passed |  |
| D | D8 creator logs in on the same device: no brand data | ✅ passed |  |
| D | D9 PWA install (Android / iPhone) and update banner | ⏭️ skipped | manual only: needs a phone and a deployed build with the service worker |
| D | D10 offline page for unloaded app/website pages | ⏭️ skipped | needs the production build + service worker (dev server has none; tests block service workers) |
| D | D10 send a message offline → Couldn't send…, text stays | ❌ failed | see Failures |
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
| E | E7 post to Everyone; reply to a brand and a creator → each sees only their own thread | ⏭️ skipped | skipped: posting to 'Everyone' or 'All brands' would notify real brands and creators on DEV |
| E | E7 (creators only) admin replies to B → A sees only A's thread, B only B's | ✅ passed |  |
| E | E8 edit without 'Notify again' → no new notification | ✅ passed |  |
| E | E8 edit with 'Notify again' → 'Updated announcement from Mira' | ✅ passed |  |
| E | E9 Unpublish → gone from feed, home card and post page | ✅ passed |  |
| E | E9 'Hide after' in the past is refused on publish | ✅ passed |  |
| E | E10 suspended Karachi creator is not in the audience of a Karachi post | ✅ passed |  |
| E | E11 390px: reply composer stays at the bottom; long words wrap | ⏭️ skipped | mobile only (390px) |
| E | E12 21 replies in a minute → too fast | ✅ passed |  |
| E | E unpublish this run's remaining test posts | ✅ passed |  |
| C | C2 admin opens brand thread from brand drawer, sends a message with a PDF | ✅ passed |  |
| C | C2 inbox search finds the brand thread; filters Brands / Creators / Unread | ✅ passed |  |
| C | C2 brand sees the message (Mira team thread) | ✅ passed |  |
| C | C4 Mark all read clears the count | ⏭️ skipped | not run: it would also mark the admin's real DEV notifications read (rule: touch only E2E rows) |
| C | C6 D-18 warning on Mark paid | ⏭️ skipped | checked in 2-campaign (step 'A12 D-18 warning') before the project's invoice exists |
