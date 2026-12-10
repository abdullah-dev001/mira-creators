# Test flows

Who reads this: the founder and anyone testing the app on DEV before launch.
Tick each `[ ]` when the "Expected" line is true. If not, write what you saw next to it.

How to test:
- Use three browsers (or one normal + two private windows): **Admin**, **Brand**, **Creator**. The 👤 line says whose window to use.
- Test on a laptop and on a phone (or the browser at 390px wide).
- DEV holds real leads and applications. Use clearly fake test data ("TEST Brand", "Test Creator"), never delete real rows, never run `db:reset` (Rule 12).
- Screens and every field are explained in `admin.md`, `brand.md`, `creator.md`, `website.md`.

Contents
- [A. Creator journey](#a-creator-journey)
- [B. Brand journey](#b-brand-journey)
- [C. Admin daily work](#c-admin-daily-work)
- [D. Edge and negative cases](#d-edge-and-negative-cases)
- [E. Announcements](#e-announcements)
- [Possible issues](#possible-issues)

---

## A. Creator journey

### A1. Apply on the website
👤 Anyone (logged out)
- [ ] Open `https://miracreators.online/creators/apply`.
  Expected: form with name, city, Instagram, TikTok, followers, niches, WhatsApp, email, check widget.
- [ ] Fill: name "Test Creator", city Lahore, Instagram `@testcreator`, followers 25000, niches "Lawn & pret", WhatsApp `0300 1234567`, a test email. Complete the check. Click **Send application**.
  Expected: success panel. No error.
👤 Admin
- [ ] Bell shows a new item "New creator application: Test Creator".
  Expected: clicking it opens Creators › Applications.

### A2. Admin accepts
👤 Admin
- [ ] Menu **Creators** → tab **Applications** → click "Test Creator".
  Expected: drawer with status New, details, WhatsApp link.
- [ ] In "City for the creator code" pick **Lahore**. Click **Accept as creator**.
  Expected: toast "Creator added". Box says "Accepted. Find them under the Creators tab…". Status = Accepted.
- [ ] Tab **Creators**. Find the new code (e.g. `LH-08`).
  Expected: row with code, City Lahore, status Applicant or Active. No login yet.
- [ ] Open the drawer. In "Visible to brands" set Status **Active**, Niches, Tier, Follower range "25k–40k", Engagement 5.2, Women 80, tick "Vetted by Mira". Save.
  Expected: saved; the list shows the tick and ER.
- [ ] In "Private — admin only" check Legal name, Instagram, Phone, Email came from the application.
  Expected: filled in (accepting creates the private row).
- [ ] (Extra) **Add creator** → city Lahore → open the new code.
  Expected: the Private card already exists (empty fields); the creator can add payout details at once.

### A3. Create login
👤 Admin
- [ ] In the creator drawer click **Create login**. Name and email are prefilled. Click **Create login**.
  Expected: temp password dialog with email + hidden password.
- [ ] Try to close without copying.
  Expected: "You have not used Copy. Once closed, this password cannot be shown again." with "Close anyway" / "Go back".
- [ ] Click **Go back**, then **Copy login details**, then **I've copied it**.
  Expected: login row now says "Has a login", "Message", "Reset password".

### A4. First login + change password
👤 Creator
- [ ] Open `/login`, paste email + temp password, **Log in**.
  Expected: sent to `/change-password` (must change before anything else).
- [ ] Type a new password (8+ chars) twice, save.
  Expected: lands on `/app/creator` ("My work"), "Hi, <first name>."
- [ ] Try `/app/creator/tasks` before changing (new private window, log in again with temp password if you skipped).
  Expected: always redirected to `/change-password` until changed.

### A5. Profile, payout details, media kit
👤 Creator
- [ ] Avatar → **Profile & rates**. Change Phone, **Save**.
  Expected: "Profile saved". "Your rates" shows the rate card Mira set (read only).
- [ ] Menu **Media kit**. Check "What brands see".
  Expected: "Brands see you as Creator LH-08…", follower range not exact count.
- [ ] In "Private": Payout method **JazzCash**, Account title, number `03001234567`. **Save private details**.
  Expected: "Saved". Home → Payments card shows "Paid to: JazzCash ••• 4567".
- [ ] "Share my media kit": switch **Public link on**, tick fields, **Save**.
  Expected: "Share link is on", link shown. **Preview** opens `/kit/<token>` with niche and stats, no code, no campaigns.
- [ ] **New link** → confirm.
  Expected: "New link made. The old one no longer works." Old URL shows "not found".

### A6. Invite (admin builds a shortlist first)
👤 Admin — needs a brand + influencer project (do B4 first, or use an existing TEST project)
- [ ] Project → tab **Creators** → **Add creators** → tick `LH-08` → **Add 1**.
  Expected: "1 added as suggested". Row status Suggested, promo code like `TEST-LH08`.
- [ ] Click the row. Fill Creator fee `50000`, Post by date, Deliverables "1 reel", Brief for this creator. Save. Upload 1 sample image (no face).
  Expected: sample shows with "Mira." watermark.
- [ ] **Share shortlist** → tick → **Share 1**.
  Expected: "1 shared with the brand". Status Shortlisted.
👤 Brand
- [ ] **Approvals** → Creators → card "Creator LH-08" → **Approve**.
  Expected: "Approved ✓" + "Undo". Admin gets "<Brand> approved LH-08".
👤 Admin
- [ ] Project → Creators → **Invite approved (1)**.
  Expected: "1 invited". Status Invited.

### A7. Accept / decline
👤 Creator
- [ ] Bell: "New campaign invite". Home → "New invites" shows project · brand, PKR 50,000, "1 reel · post by …".
- [ ] (Decline test, on a second test creator) **Decline** → dialog "Decline this invite?" → **Decline**.
  Expected: "Declined". Admin gets "<code> declined the invite". Brand sees "Not available".
- [ ] On LH-08: **Accept**.
  Expected: "Accepted. Mira will send the agreement." Invite moves to "Your campaigns" (Accepted). Admin gets "LH-08 accepted the invite". Brand sees "Confirmed".

### A8. Contracted
👤 Admin
- [ ] Creator row → drawer → "Agreement signed on" = today → **Mark contracted**.
  Expected: "Contracted · 1 deliverables created". Deliverables tab shows "LH-08 · Reel", Pending.
- [ ] Try a future date.
  Expected: refused.
👤 Creator
- [ ] **Tasks** → "Active · 1" → open it.
  Expected: Post date, Your fee, Promo code + Copy, checklist "LH-08 · Reel" "Draft due", Brief + "Notes for you".
👤 Admin
- [ ] Creator drawer → **Drafting**.
  Expected: status Drafting. Brand sees "Making content".

### A9. Draft (Drive link + image)
👤 Creator
- [ ] Task → **Upload draft** → "Video (Drive link)". Paste a **folder** link.
  Expected: "Use the link of one file, not a folder."
- [ ] Paste a single-file Drive link shared "Anyone with the link". Add a note. **Send draft**.
  Expected: preview shows; "Draft sent to Mira". Badge "With Mira". Admin gets "Draft submitted: LH-08 · Reel". CC status Draft submitted.
- [ ] (On a "post" deliverable or by switching type) "Image or PDF" → choose a JPG under 10 MB → **Send draft**.
  Expected: progress bar, "Draft sent to Mira". "Your versions · 2".

### A10. Admin feedback → resubmit
👤 Admin
- [ ] Project → **Deliverables** → "LH-08 · Reel" → Feedback tab → "Feedback for the creator": "Show the fabric close up." Save. Status → **Changes requested**.
- [ ] Creators tab → LH-08 → **Changes requested**.
  Expected: CC status Changes requested.
👤 Creator
- [ ] Bell "Changes requested". Task shows "Changes needed" + "Feedback from Mira".
- [ ] **Upload new version** → new Drive link → **Send draft**.
  Expected: version 2, "With Mira". CC back to Draft submitted.

### A11. Brand approval
👤 Admin
- [ ] Deliverable drawer → Files → Add file: Source **Drive link** (from **Mira's own Drive**), Kind **Watermarked preview**, version 2 → **Add file**.
- [ ] **Send to brand**.
  Expected: button only works once a preview/final exists. Status Sent to brand. Brand gets "Content ready for your review".
👤 Brand
- [ ] **Approvals** → Drafts → card → **Approve**.
  Expected: "Approved". Card moves to Approved tab. Admin gets "<Brand> approved LH-08 · Reel".
👤 Creator
- [ ] Task badge "Approved · post it", "Approved caption" (if any), "Add post link" form.

### A12. Post link → live
👤 Creator
- [ ] Paste `https://example.com/x` → **Save post link**.
  Expected: "Paste the https link of your live Instagram, TikTok, YouTube or Facebook post."
- [ ] Paste a real `https://www.instagram.com/reel/…` → **Save post link**.
  Expected: "Post link saved". "Your live post" + "Change link". Badge "Live". Tasks → moves to "Done".
👤 Admin
- [ ] Money → **Payouts** → "To pay" shows LH-08 · PKR 50,000 once (made when the brand approved the draft, or when the post went live, whichever came first; never twice).
👤 Brand
- [ ] Campaign shows LH-08 "Live". Content library shows the item with "View the live post".

### A13. Payout paid
👤 Admin
- [ ] Money → **Payouts** → LH-08 → **Mark paid**.
  Expected: "Send to · Mira only" shows the JazzCash details. If the brand paid under 50% → D-18 warning "…You can still mark it paid."
- [ ] Method JazzCash, Paid on today, Reference, optional proof → confirm.
  Expected: status Paid; "Paid this month" grows.
👤 Creator
- [ ] Bell "Payment sent". **Payments** → Payouts: "Paid <date> · JazzCash" (+ proof link). Pending total drops.

---

## B. Brand journey

### B1. Website brief
👤 Anyone (logged out)
- [ ] `/brief` → fill name, brand "TEST Brand", email, WhatsApp `0321 7654321`, city, service **Influencer marketing**, budget, launch, message. Check widget → **Send brief**.
  Expected: "Thanks, we have your brief."
👤 Admin
- [ ] Bell "New lead: TEST Brand". **Brands & leads** → Leads shows it (New, source Website brief).

### B2. Lead → brand
👤 Admin
- [ ] Open the lead. Status **Contacted**, Next follow-up tomorrow, Notes. **Save**.
  Expected: "Lead saved".
- [ ] **Convert to brand**.
  Expected: `Brand "TEST Brand" created`. Box: "Linked to a brand…".
- [ ] Tab **Brands** → TEST Brand → Profile: Industry Lawn, City, Status **Active** (it starts as Lead). Save. Upload a logo under 2 MB.

### B3. Create brand login
👤 Admin
- [ ] Brand drawer → **Members** → **Add member** → Full name, Login email, Role **Owner** → **Create login** → copy → "I've copied it".
  Expected: member row with "has not changed temp password".
👤 Brand
- [ ] `/login` → temp password → forced to `/change-password` → new password.
  Expected: `/app/brand`, "Hi, <name>.", "Needs your action": "Nothing waiting for you. You are all caught up."

### B4. Locked services + demo request
👤 Brand
- [ ] **Services**.
  Expected: "Active" says "No active services yet." (until admin activates). "Available for you" shows locked cards with "Request a quote" ("See a demo" for AI automation). No prices.
👤 Admin
- [ ] Brand drawer → **Services** → Social media → **Edit teaser**: headline, body, "Show this teaser to the brand" on → **Save teaser**.
👤 Brand
- [ ] Refresh Services: the custom teaser card is first.
- [ ] Click **Request a quote** on it → optional message → **Send request**.
  Expected: "We'll message you within a day." Card: "Requested ✓ · We'll message you within a day".
👤 Admin
- [ ] Leads: new lead, source **Locked service**.

### B5. Project
👤 Admin
- [ ] Brand drawer → Services → Influencer marketing → **Active**.
- [ ] **Campaigns** → **New project** → Brand TEST Brand → Service Influencer marketing → Title "TEST Lawn launch", dates → Brief (product, goal, platforms Instagram, 3 creators, budget) → **Create project**.
  Expected: "Project created", status Draft, stage Brief, **visible to brand** by default.
- [ ] Overview → Status **Active**. Stage bar → click **Shortlist** → **Move**.
  Expected: "Moved to Shortlist".
👤 Brand
- [ ] Home "Active projects" shows the project with progress. **Campaigns** → open it: stage bar, "Content for review" empty, "Creators": "Mira will add creators here."

### B6. Shortlist (codes only)
👤 Admin — add 3 creators, fill fees, share (as A6).
👤 Brand
- [ ] Bell "3 creators need your approval". Approvals badge = 3.
- [ ] **Approvals** → Creators.
  Expected: each card shows only "Creator LH-xx", niches · city, Followers range, Engagement band, Women %, fee, deliverables, watermarked samples. **No name, handle, link, phone or email anywhere.**
- [ ] Right-click a sample → Open image in new tab.
  Expected: a signed storage URL with no name in it; image has "Mira." watermark.

### B7. Approve / pass
👤 Brand
- [ ] Approve LH-08, **Pass** on another, then **Undo** the pass and Pass again.
  Expected: "Approved ✓" / "Passed"; Undo puts the card back to Approve / Pass.
- [ ] Phone (390px): heading "1 creator needs your yes", chips "To decide / Approved / All", swipe to the next card.
👤 Admin
- [ ] Creators tab: statuses Brand approved / Brand passed; Money card: Creator fees, Agency fee, Brand pays.

### B8. Drafts: approve / request changes
(Admin sends a draft as in A11.)
👤 Brand
- [ ] **Approvals** → **Drafts · 1** → card shows "Preview v1"-type file (no original file name).
- [ ] **Request changes** → empty → **Send to Mira**.
  Expected: error asking for text.
- [ ] Type "Brighter light please" → **Send to Mira**.
  Expected: "Sent to the Mira team". Admin gets "<Brand> asked for changes on …"; the deliverable is back to "In review" with Brand feedback. The creator gets nothing until Mira writes "Feedback for the creator" and sets Changes requested.
- [ ] After Mira sends a new version: **Approve**.
  Expected: "Approved". Approved tab lists it with "Your feedback".

### B9. Report published + PDF
👤 Admin
- [ ] Project → **Reports** → **New report** → title, period → **Create report**.
- [ ] **Fill from project** (billed creator fees + Mira fee), **Add row** for LH-08 (views, reach, promo revenue, internal cost), add a screenshot. **Save report**.
  Expected: "Brand sees" cards use billed amounts; "Mira only" shows internal cost.
- [ ] **Preview** → **Publish** → confirm.
  Expected: Published chip; PDF made; editor locked ("Unpublish to edit…").
👤 Brand
- [ ] Bell "New report: …". **Reports** → open it: 9 KPI cards, "Costs use what you were billed…", Per creator table with codes, **Download PDF**.
- [ ] Open the PDF.
  Expected: same numbers as the screen, codes only, no internal cost.

### B10. Invoice issued + PDF
👤 Admin
- [ ] **Invoices & payouts** → **New invoice** → TEST Brand + project → **Create draft**.
- [ ] **Line per creator**.
  Expected: "Creator fee — LH-08" PKR 50,000 per contracted creator.
- [ ] Check totals: Mira fee = max(20%, 20,000). Add a Service line. **Save**.
- [ ] **Issue** → dates → **Issue invoice**.
  Expected: "Issued MIRA-2026-000N". Locked. PDF exists ("Open PDF").
👤 Brand
- [ ] Bell "New invoice MIRA-…". Home "Invoices" card shows balance. **Invoices** → open: lines, Creator fees / Mira fee separate, "How to pay", **Download PDF**.

### B11. Payments
👤 Admin
- [ ] Invoice drawer → **Record payment** → 50% of total, Bank transfer, today, reference, proof PDF → **Record payment**.
  Expected: status Part paid, Balance halves.
👤 Brand
- [ ] Invoice shows "Part paid", "Payments received" lists it. Filter **Unpaid** still shows it.
👤 Admin
- [ ] Record the rest.
  Expected: Paid. Brand Home: "No unpaid invoices."

### B12. Service activated
👤 Admin
- [ ] Brand drawer → Services → Social media (the one the brand requested) → **Active**.
  Expected: the open "Locked service" lead becomes **Won** (D-34).
👤 Brand
- [ ] Services: Social media under "Active"; no longer a locked card.

---

## C. Admin daily work

### C1. Today list
👤 Admin
- [ ] Open `/app/admin`.
  Expected: "New for you" (up to 12 unread) and "Overdue and due".
- [ ] Make one of each due: a lead with follow-up today, a deliverable with due date yesterday, an issued invoice with due date yesterday, a payout due today.
  Expected: four rows with counts. Deliverables → Projects with "Late deliverables only"; Creator payouts → Money on the Payouts tab.
- [ ] Clear them.
  Expected: "Nothing overdue." / "You're all caught up."

### C2. Inbox
- [ ] **Inbox**: chips All / Brands / Creators / Unread; search "TEST".
  Expected: search finds brand and creator threads; creator thread title "LH-08 · Test Creator".
- [ ] Open a brand thread, send a message with a PDF.
  Expected: appears at once; brand sees it within 15 s if the thread is open (60 s for the badge).

### C3. Messages (masking)
👤 Brand
- [ ] Send "call me 0300 1234567 or test@x.com, insta @mybrand, https://mysite.pk".
  Expected: brand sees "[hidden by Mira]" in each place + "Contact details hidden"; first time the notice "Contact details are hidden. Mira handles all coordination."
👤 Admin
- [ ] The message has "Masked · view original"; clicking shows the original.

### C4. Notifications
- [ ] Bell → click an item: it opens the link and turns read. **Mark all read** clears the count.

### C5. Leads pipeline
- [ ] Filters Status / Source / Service each change the list (server side).
- [ ] Move a lead New → Contacted → Demo booked → Proposal sent → Won / Lost and save each time.
  Expected: "Lead saved"; submitted fields cannot be edited.

### C6. Money — fee rules
- [ ] Draft invoice with creator fees **1,00,000** → Mira fee **20,000**, total **1,20,000**.
- [ ] Creator fees **60,000** → Mira fee **20,000** (minimum), total **80,000**.
- [ ] Type a Mira fee override 15,000 with no reason → **Save**.
  Expected: "Give a reason for the Mira fee override."
- [ ] Add reason "Launch discount" → Save.
  Expected: total uses 15,000, label "Mira fee (override)". Brand never sees the reason.
- [ ] Discount larger than total.
  Expected: "The discount is larger than the invoice."
- [ ] Issued invoice with a payment → **Void**.
  Expected: disabled: "Void its payments first."
- [ ] Void the payment (reason), then **Void + new draft** (reason).
  Expected: old invoice Void (number kept); a new draft copy opens. Brand sees the old one as Void.
- [ ] D-18: on a project with no paid invoice, **Mark paid** a payout.
  Expected: warning "…Mira's policy is to pay creators after at least 50%. You can still mark it paid." Payment still allowed.

---

## D. Edge and negative cases

### D1. Accounts and routes
- [ ] Logged in as **Brand**, open `/app/admin` and `/app/creator/tasks`.
  Expected: sent back to `/app/brand`. No admin or creator data loads.
- [ ] Logged in as **Creator**, open `/app/brand/approvals` and `/app/admin/money`.
  Expected: sent back to `/app/creator`.
- [ ] Logged out, open `/app/brand/invoices`.
  Expected: `/login?next=/app/brand/invoices`; after login you land there.
- [ ] `/login?next=https://evil.com`.
  Expected: next is ignored; you land on your own home.
- [ ] `/app/brand/nope`.
  Expected: in-app "Page not found" with menus still visible.
- [ ] `/signup` as a new brand person.
  Expected: `/pending` page; any `/app/...` URL also goes to `/pending`.
- [ ] Admin → Settings → Pending accounts → **Reject**.
  Expected: confirm first, then "Account rejected". That person now sees "Account suspended" + "Log out" on every app page.
- [ ] Admin → Brands → TEST Brand → Members → **Suspend** a member who is logged in on a phone.
  Expected: on the phone, within a minute (or on the next tap), nothing loads any more and the "Account suspended" screen shows. **Reactivate** → they can log in again.
- [ ] Approve a pending brand signup without picking a brand.
  Expected: "Pick the brand this person belongs to."

### D2. Duplicate actions
- [ ] Brand: request the same locked service twice.
  Expected: second toast "Already requested. We'll message you within a day."; still one lead.
- [ ] Website: send `/brief` twice with the same email within 10 minutes.
  Expected: both show success; only one lead row.
- [ ] Double-click **Send brief** / **Issue invoice** / **Record payment** fast.
  Expected: button shows a spinner and disables; one row only.

### D3. Bad input
- [ ] `/brief` WhatsApp `12345` or `+44 7700 900000`.
  Expected: "Enter a Pakistani WhatsApp number, e.g. 0300 1234567".
- [ ] Draft Drive link `https://dropbox.com/x`.
  Expected: "Paste a Google Drive link (https://drive.google.com/…)."
- [ ] Admin deliverable Add file with `http://drive.google.com/...` (not https).
  Expected: same Drive error.
- [ ] Upload a 12 MB JPG as a creator draft.
  Expected: "That file is over 10 MB. Videos go through Google Drive."
- [ ] Rename `clip.mp4` to `clip.png` and upload (creator draft, message attachment, admin file).
  Expected: refused: "Use a JPG, PNG, WebP image or a PDF." / "Only images (JPG, PNG, WebP) or PDFs up to 10 MB." / "Only JPG, PNG, WebP or PDF. Videos go on Google Drive."
- [ ] Brand logo 3 MB.
  Expected: "Logo must be under 2 MB."
- [ ] Report CSV over 2 MB / a .xlsx file.
  Expected: "The file is larger than 2 MB." / "Choose a .csv file."

### D4. Messages
- [ ] Creator sends phone / email / @handle / link.
  Expected: masked as in C3.
- [ ] Send 21 messages in one minute.
  Expected: "You're sending too fast, wait a minute." Text stays in the box.
- [ ] Paste 4,001 characters.
  Expected: "That message is too long (max 4,000 characters)."
- [ ] Attach 6 files.
  Expected: "Up to 5 files per message."
- [ ] Brand attaches "Ayesha-Khan-invoice.pdf".
  Expected: shows as "Document 1" to the brand and creator sides; admin sees the real name.

### D5. Brand tries to find a creator's identity
👤 Brand — check every place:
- [ ] Approvals cards, Campaign "Creators" card, report table, report PDF, invoice lines, invoice PDF.
  Expected: only codes (LH-08).
- [ ] Notification texts.
  Expected: codes only ("<code>"), "Content ready for your review".
- [ ] File names: download a final file / PDF from Content library.
  Expected: no creator name in the file name or metadata. Images are re-encoded; PDFs say "Mira Creators" for title / author / creator / producer and have no XMP.
- [ ] Image URLs (open in new tab).
  Expected: storage paths with ids, no names.
- [ ] Browser DevTools → Network: inspect `brand_shortlist` and other responses.
  Expected: no `full_name`, handles, phone, email, `user_id`, `creator_id` of a creator.
- [ ] Try `/kit/<any token>` guessing.
  Expected: not found; the brand has no way to get a creator's kit link from the app.
- [ ] Messages: no way to pick or message a creator.

### D6. Creator tries to see money or brand staff
👤 Creator
- [ ] Task, Invites, Payments.
  Expected: own fee only. No Mira fee, no invoice, no brand payment status, no brand staff names.
- [ ] DevTools → Network on Tasks/Invites.
  Expected: brief has no budget fields; no `agency_fee_pct`, `internal_notes`, invoice data.
- [ ] Open `/app/brand/team` or `/app/admin/money`.
  Expected: redirected to `/app/creator`.

### D7. Issued invoice edit
👤 Admin
- [ ] Open an issued invoice.
  Expected: no line editing, no Save. Only payments, PDF, Void / Void + new draft.

### D8. Shared phone + logout
- [ ] On a phone log in as Brand, open Invoices, **Log out**.
  Expected: back to the website / login. Press Back: no invoice data shows (cache cleared).
- [ ] Log in as Creator on the same phone.
  Expected: no brand data appears anywhere, even for a second.

### D9. PWA
- [ ] Android Chrome: avatar menu → **Install app** (or Home install card).
  Expected: installs; opens full screen at `/app`.
- [ ] iPhone Safari: install card shows Share → Add to Home Screen steps; "Not now" hides it for 14 days.
- [ ] Deploy a new version while the app is open (or wait for the hourly check).
  Expected: bar "New version available." with **Later** / **Refresh**; Refresh loads the new version.

### D10. Offline
- [ ] Open the app, turn on airplane mode, open a page not yet loaded.
  Expected: "You're offline · Check your internet connection, then try again."
- [ ] Open a website page offline.
  Expected: same offline page (website is not cached).
- [ ] Send a message offline.
  Expected: "Couldn't send. Check your connection and try again." Text and files stay.

---

## E. Announcements

👤 Admin
- [ ] **Announcements → New announcement**: text with a link, an image (a phone photo), audience "All creators", city Lahore. **Save draft**.
  Expected: Draft in the list; nobody is notified; no creator sees it.
- [ ] **Publish**. Expected: Lahore creators get "New announcement from Mira"; Karachi creators and brands get nothing.
- [ ] **Copy for WhatsApp** and paste. Expected: the text, an empty line, the link.
👤 Creator (Lahore)
- [ ] Bell → the post opens. Home shows the "New announcement" card. The image loads; download it: no location data.
- [ ] Reply "call me 0300 1234567". Expected: "[hidden by Mira]".
👤 Creator (Karachi)
- [ ] Open `/app/creator/announcements/<id of that post>` by hand. Expected: "This announcement is no longer available."
👤 Admin
- [ ] Replies tab shows the Lahore creator (unread dot); open, "show original" shows the number; reply.
- [ ] Seen by: the Lahore creator with a time; Not seen yet: the other Lahore creators.
👤 Second Lahore creator
- [ ] Open the post. Expected: no replies from anyone else, no counts, empty conversation.
👤 Admin
- [ ] Post to "Everyone", reply to a brand and to a creator under it. Expected: each sees only their own thread.
- [ ] Edit the post without "Notify again" → no new notification; with it → "Updated announcement from Mira".
- [ ] Set "Hide after" to a past time / Unpublish. Expected: gone from feeds, home cards and badges.
- [ ] Suspend a creator. Expected: they get nothing (no feed, no notification).
- [ ] At 390px: the composer stays at the bottom above the tab bar; long words wrap.
- [ ] Send 21 replies in a minute. Expected: "You're sending too fast, wait a minute."

---

## Possible issues

Found while reading the code, then fixed on 2026-12-09 (migrations 0017–0017d, test `supabase/tests/0017_guide_fixes.test.sql`). Each item says what changed.

1. **Today → "Creator payouts due" opened the wrong tab.** Fixed: Money reads its tab from the URL (`?tab=payouts`).
2. **Today → "Deliverables past due" went to the full Campaigns list.** Fixed: it opens Projects filtered to "Late deliverables only" (`?overdue=1`, chip to clear).
3. **"Profile & rates" had no rates.** Fixed: admin edits the rate card in the creator drawer (Reel, Story set, Post, UGC video); the creator sees "Your rates" read only (D-32).
4. **Payout depended on admin clicking "Draft approved".** Fixed: one pending payout is made when the deliverable reaches Approved by brand **or** the post goes live (post link / Posted), whichever comes first, never twice (a cancelled payout is not remade). Existing rows were backfilled.
5. **Brand "Request changes" showed "Changes needed" to the creator with no text.** Fixed: it goes back to "In review" (With Mira) and notifies admin only; the creator hears once Mira writes feedback and sets Changes requested.
6. **Brand Approvals badge counted only creators.** Fixed: shortlist waiting + drafts to review.
7. **Brands had no bell on phones.** Fixed: the bell sits next to the menu button.
8. **Admin "Search Mira" box did nothing.** Fixed: removed.
9. **Placeholders.** Fixed: admin Profile is the real profile page (name, phone, password, theme); Settings → General removed; the brand drawer's Projects and Invoices tabs list the brand's projects and invoices.
10. **No way to suspend / reactivate / remove a member.** Fixed: "Suspend" / "Reactivate" on brand members and creator logins, "Remove" on members (no brand left = suspended). Suspending deletes the sessions, and every policy, RPC and storage rule used by brands and creators checks that the account is active, so a signed-in phone loses access at once. The SQL test proves a suspended brand member and creator get nothing from any table, RPC or file with their old session.
11. **Dialogs closed before the save finished; "Reject" had no confirm.** Fixed: pending Approve, lead and application drawers close only on success; Reject asks to confirm.
12. **Delete without confirm.** Fixed: deliverable file, creator sample, report "Delete draft" / "Unpublish", screenshots, invoice "Delete draft" and "Remove from campaign" all ask first.
13. **Application niches did not match creator niches.** Fixed: website labels are mapped ("Lawn & pret" → lawn + pret, "Formal & bridal" → formal, "Modest fashion" → modest, "Other" dropped) on accept, and existing creators were cleaned.
14. **Service-page buttons went to WhatsApp.** Fixed: "Send a brief" → `/brief?service=…` (WhatsApp is the second button).
15. **No "Log in" link on the website.** Fixed: header, phone menu and footer.
16. **"Add member" not prefilled; converted brand stayed "Lead".** Fixed: Add member is prefilled from the brand's lead, and the lead drawer offers "Set brand active".
17. **PDF metadata could carry a creator's name.** Fixed: every uploaded PDF (deliverable files, creator drafts, message files, payment proofs) is rewritten in the browser with pdf-lib: no author / creator / title / producer / XMP, all set to "Mira Creators". Invoice and report PDFs are generated with the same neutral values. Images were already re-encoded on every upload path (checked).
18. **The app can't check a Drive link is Mira's own (D-14).** Partly fixed: "Send to brand" needs the tick "This video link is from Mira's own Drive (D-14)" when a brand file is a Drive link. Google does not let the app check the owner without Drive API access, so the tick is the control.
19. **Brand-facing text was not checked for creator names.** Fixed as a warning (not a block): deliverable title / caption, report title / summary / highlights / row labels and invoice lines are checked against the legal names, name parts and handles of the project's creators; a match shows "This text may name a creator" with "Edit the text" / "Save anyway". Project titles are set before any creator joins, so they are not checked.
20. **Deliverable Status dropdown allowed any jump.** Fixed: only allowed next steps; "Published" needs the post link (also enforced in the database); database messages are shown.
21. **New projects were visible to the brand by default.** Fixed: hidden by default; "Show to brand" switch in New project.
22. **The public media kit can show exact engagement, a name and contact.** Won't fix: D-40 lets creators share their own media kit, and contact only shows if the creator types it. The shortlist never links to it.
23. **Two phone fields.** Fixed: Profile "Phone" says "For your Mira login account."; the Media kit field is "WhatsApp number" (used for payouts and coordination).
24. **No screen to add a lead by hand.** Fixed: "New lead" in Leads (source WhatsApp or Manual; the database accepts only those two from admin).
25. **Paused / Ended services showed as locked cards.** Fixed: Paused shows under "With Mira" with a "Paused" badge; Ended stays a locked card.
26. **A creator could not add payout details until admin saved the Private card.** Fixed: the private row is made automatically with every creator (Add creator, Accept application, new profile on signup approval); existing creators were backfilled.
27. **Change password did not ask for the current password.** Fixed: current password is checked first ("Your current password is wrong.").
