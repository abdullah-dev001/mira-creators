# Guide: admin (Mira team)

Who reads this: the founder and anyone testing the admin side.
Routes start with `/app/admin`. Only role "admin" gets in; anyone else is sent to their own home.
"D-xx" = `docs/context/06-decisions-log.md`. "Rule n" = hard rule in `CLAUDE.md`.

Contents
- [The shell (menus, bell, account)](#shell)
- [Home — Today](#home)
- [Inbox](#inbox)
- [Announcements](#announcements)
- [Campaigns (all projects)](#campaigns)
- [Project page](#project-page)
  - [Creators tab](#creators-tab) · [Overview](#overview-tab) · [Deliverables](#deliverables-tab) · [Files](#files-tab) · [Reports](#reports-tab) · [Activity](#activity-tab) · [Money](#money-tab)
- [Brands & leads](#brands-leads)
- [Creators](#creators)
- [Social media / UGC orders / Tech projects](#other-project-lists)
- [Reports (all)](#reports)
- [Invoices & payouts](#money)
- [Settings](#settings)
- [Profile](#profile)

Things every list has (not repeated below):
- Loading: grey skeleton blocks.
- Error: a message + "Try again".
- Paging: 30 rows a page, "Load more" button. On phones the next page loads by itself when you scroll to it (D-42, Rule 13).
- From 640px a list is a table; below 640px each row is a card.
- Drawers open from the right (from 640px) or as a bottom sheet (phones). Escape closes them.
- Toasts appear for a few seconds: green = done, red = failed.

---

## Shell

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Rail (desktop ≥1024px, far left) | "M." tile, Home icon, Messages icon (→ Inbox), bell, avatar menu. | Slack-like layout (D-13, D-28). |
| Sidebar | Mira logo + "ADMIN" badge, menu, "Active campaigns" list (`# slug` of active projects, or "None yet"). | |
| Menu | Home · Inbox (unread badge) · Campaigns · Brands & leads · Creators · Social media · UGC orders · Tech projects · Reports · Invoices & payouts · Settings. | `src/app/nav.ts`. |
| Top bar | Page title + theme toggle (sun/moon). | D-28: no duplicate controls on desktop. |
| Bell | Unread count. Opens Notifications drawer (see below). Polls every 60 s while the tab is visible. | D-10, D-46. |
| Avatar menu | Your name + "Admin", Profile, Install app (Chrome/Edge only), Log out. | |
| "New version available" bar | "Later" / "Refresh" when a new deploy is ready (checked every hour). | PWA updates (D-47). |

Notifications drawer:
- List newest first, unread rows bold with a dot.
- Click a row → marks it read and opens its link.
- "Mark all read" when there are unread rows.
- Empty: "You're all caught up."
- Admin gets: new lead, new creator application, brand approved/passed a creator, creator accepted/declined an invite, draft submitted, brand approved / asked for changes, new message from a brand or "creator LH-07".

Tablet (640–1023px): no rail; a menu button in the top bar opens the sidebar as a drawer; bell + avatar in the top bar.
Mobile (390px): bottom tabs Home · Projects · Creators · Money · More. "More" opens the full menu. Top bar shows "M." tile, "ADMIN" badge, bell and avatar. Avatar menu on phones also has "Light theme / Dark theme".

---

## Home

Route: `/app/admin`. Title "Today".
Purpose: what needs the team now (P13).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "New for you" card | Up to 12 unread notifications. Click → mark read + open link. Empty: "You're all caught up." | Daily start point. |
| "Overdue and due" card | Only rows with a count > 0: Deliverables past due (→ Projects filtered to "Late deliverables only"), Invoices overdue (→ Invoices & payouts), Lead follow-ups due (→ Leads tab), Creator payouts due (→ Money, Payouts tab). Empty: "Nothing overdue." | Dates use Pakistan time. |

Counts mean:
- Deliverables past due: due date before today and not approved by brand / published / cancelled.
- Invoices overdue: Unpaid or Part paid and due date before today.
- Lead follow-ups due: "Next follow-up" today or earlier on open leads.
- Creator payouts due: payouts not paid with a due date today or earlier.

Mobile (390px): the two cards stack.

---

## Inbox

Route: `/app/admin/inbox` and `/app/admin/inbox/:threadId`.
Purpose: all conversations with brands and creators. There are no brand↔creator threads (Rule 1, D-41).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Search box | "Search brands or creators". Search runs in the database. | D-42. |
| Filter chips | All · Brands · Creators · Unread. | |
| Thread row | Avatar (square = brand, round = creator), title (brand name, or "LH-07 · Legal name"), `# project` if a project thread, last message ("You: …" if yours), time, "Brand"/"Creator" chip, unread count. | |
| Empty list | "No conversations yet. Start one from a brand, creator or project." / "No conversations match." | Threads open from "Message" buttons. |
| Conversation header | Back arrow (phones), title, `# project · Brand/Creator`, "Archived" chip if archived. | |
| Messages | Grouped by day ("Today", "Yesterday", "Mon 14 Dec"). Same sender within 5 min = one group. "Load older" at the top (also loads when you scroll up). | Latest 30 first (D-42). |
| "Masked · view original" | On a brand/creator message where contact details were hidden. Click to see the original text (admin only). | D-41: masking, originals kept for admin. |
| Attachments | Images show inline; PDFs as a chip. Admin sees real file names. | |
| Composer | "Write a message". Enter sends, Shift+Enter = new line. Paperclip: up to 5 images/PDFs, 10 MB each. Counter shows near 4,000 chars. | D-41 limits. |
| Composer errors | "You're sending too fast, wait a minute." (20/min) · "That message is too long (max 4,000 characters)." · "Only images (JPG, PNG, WebP) or PDFs up to 10 MB." · "Up to 5 files per message." · "You can't send messages in this conversation." · "Couldn't send. Check your connection and try again." Your text and files come back. | |
| Links | Only admin messages get clickable https links. | D-41. |
| "Pick a conversation." | Right side on desktop when none is open. | |

Freshness: an open thread checks every 15 s; list and badge every 60 s, only while the tab is visible (Rule 5, D-10).
Mobile (390px): list first; tapping a thread opens it full screen with a back arrow; composer stays above the keyboard and the home bar.

---

## Announcements

Route: `/app/admin/announcements`, `/app/admin/announcements/:id` and `?user=<id>` (one person's thread; notification links open it).
Purpose: post news to creators, brands or everyone and answer each person privately (D-51).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| List | Every post, newest first, with status (Draft / Published / Unpublished / Expired), audience, "Seen by N", conversations and unread count. Filter: All · Published · Drafts · Unpublished · Expired. | |
| New / Edit | Text (≤2,000, plain), link (https only), image (JPG/PNG/WebP, re-saved as JPEG without location/camera data, ≤5 MB, private, shown through 10-minute links), audience (Everyone · All creators · All brands), creator filters by city and niche (none = every creator), "Pin to the top", "Hide after" (expiry). Buttons: Save draft · Publish. | |
| Publish | The first publish notifies every active person in the audience. Publishing again after Unpublish does not notify again. | |
| "Notify again" | Only when editing a published post, off by default: sends a new notification ("Updated announcement from Mira") to the audience. Without it, edits are silent and the post shows "edited". | |
| Unpublish | Confirm dialog. Brands/creators stop seeing the post and their threads. | |
| Copy for WhatsApp | Post text + link as plain text. | Share in groups. |
| Seen X / Y | Y = active people in the audience now (worked out at read time), X = how many of them opened it. | |
| Replies tab | One row per person (name · brand, or code · name, and Brand/Creator), last reply, unread dot. All · Unread. Opens that person's thread. | |
| Thread | Their replies + yours. Masked replies show "Contact details were hidden · show original". "Hide reply" hides it from them too. Your reply goes only to that person. | |
| Seen by tab | Seen (who + when) · Not seen yet. Admin only. | |
| Home | "N announcement replies waiting" card. | |

Badge: "Announcements" = threads with an unread reply.

---

## Campaigns

Route: `/app/admin/projects`. Menu label "Campaigns"; it lists projects of every service.
Purpose: find any project.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Service filter | All · Influencer marketing · Social media management · UGC videos · AI automation · Shopify store setup · Web development · App development. | |
| Brand filter | Type-to-search brand picker ("All brands"). | D-44. |
| Status filter | All · Draft · Active · On hold · Completed · Cancelled. | Project lifecycle. |
| Stage filter | Shows only when one service is picked. Stages of that service (see Project page). | |
| "New project" button | Opens the 4-step wizard (below). | |
| Columns | Project (title + `# slug`), Brand, Service, Stage (name + progress bar), Due, Status. | |
| Empty | "No projects yet." / "No projects match." | |

New project wizard (dialog):
1. **Brand** — searchable picker; ended brands are hidden. Error "Pick a brand."
2. **Service** — dropdown of the services this page offers. Error "Pick a service."
3. **Details** — Title (2–160, "Give the project a name."), Start date, Due date ("Due date must be after the start date.").
4. **Brief** — fields depend on the service:
   - Influencer: Product, Goal, Audience, Cities (commas), Platforms (Instagram / TikTok / YouTube / Facebook / Other), Number of creators, Budget for creator fees (PKR), Launch date, Do's, Don'ts.
   - SMM: Platforms, Posts per month, Reels per month, Tone, Competitors, Monthly theme.
   - UGC: Product, Number of videos, Video length, Hooks / angles, Usage rights period.
   - Tech (AI, Shopify, Web, App): Scope summary, Pages / features (one per line), Links (one per line), Deadline.
- Buttons: Back · Next · Create project. Success: toast "Project created" and the project page opens.
- New projects start as status "Draft", first stage, and **visible to the brand** (switch it off in Overview if needed).

Mobile (390px): filters stack; rows are cards; wizard is a bottom sheet.

---

## Project page

Route: `/app/admin/projects/:id` (tab in `?tab=`).
Purpose: run one project.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Breadcrumb | Campaigns › `# slug`. | |
| Title line | Title, then brand · service · platforms. | |
| Chips | Status, "Hidden from brand" (if hidden), "Starts …", "Due …". | |
| "Message brand" | Opens (or creates) the brand thread for this project in the Inbox. | D-41. |
| Stage bar | All stages of the service; click one → "Move stage? A → B. The brand sees the new stage." → Cancel / Move. Toast "Moved to …". | Every change is logged (stage history). |
| Tabs | Creators (influencer + UGC only, default there) · Overview · Deliverables · Files · Reports · Activity · Money. | |

Stages per service:
- Influencer: Brief → Proposal → Shortlist → Contracting → Drafts → Live → Report → Closed.
- SMM: Onboarding → Calendar → Production → Approval → Scheduled → Reporting.
- UGC: Brief → Scripting → Shooting → Editing → Review → Delivered.
- Tech: Discovery → Design → Build → Review → Launched → Maintenance.

Mobile (390px): stage bar scrolls sideways; tabs scroll sideways.

### Creators tab

Influencer and UGC projects only. The shortlist and every creator's path (D-37, D-38).

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "Add creators" | Dialog: search code/city, filters City / Niche / Tier, list of active creators not on the project ("LH-07 · Lahore · Lawn, Pret · 25k–40k · 5.2%"). Tick → "Add N". Toast "N added as suggested". Each gets a promo code like `NOOR-LH07`. | Start a shortlist. Rows start hidden from the brand. |
| "Share shortlist" | Shows when there are "suggested" rows. Dialog lists them ("· no samples" warning). Tick → "Share N". Toast "N shared with the brand". | Brand sees code, city, niche, follower range, engagement band, women %, fee, deliverables, watermarked samples. Never names, handles or contacts (D-06, D-37). |
| "Invite approved (N)" | Shows when the brand approved some. Invites all of them at once. Toast "N invited". | Creators get an invite (D-38). |
| Columns | Creator (code square + code, first niche · followers), Deliverable, Fee, Status, Post (post-by date). Click → drawer. | |
| Money card | Creator fees · Agency fee (pct %) · Brand pays. Note "Counts every creator not passed, declined or dropped · minimum agency fee applies". | Creator and agency fees always separate (Rule 8, D-04). |
| Empty | "No creators yet. Add some to build a shortlist." | |

Campaign creator statuses (what each means):
| Status | Meaning |
|---|---|
| Suggested | Added by Mira, hidden from the brand. Can be removed. |
| Shortlisted | Shared; the brand is deciding. |
| Brand approved / Brand passed | The brand's choice (it can "Undo"). |
| Invited | Invite sent; waiting for the creator. |
| Accepted / Declined | Creator's answer. |
| Contracted | Agreement signed; deliverables created. |
| Drafting | Working (set by admin). |
| Draft submitted | Creator sent a draft (set by the database on upload). |
| Changes requested | Mira asked for changes. |
| Draft approved | Mira approved; creator may post after brand approval. |
| Posted | Every deliverable is live. A payout is created. |
| Reported / Paid | After the report / after payment. |
| Dropped | Taken off the campaign (logged). |

Campaign creator drawer (click a row):
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Header line | Status + city · niches · followers · ER. | Admin sees exact ER; brands see a band (D-37). |
| Next step box | Depends on status: Suggested → "Hidden from the brand…" + "Remove from campaign" (confirm). Shortlisted → "The brand is deciding." + "Take back from brand". Brand approved → "Use 'Invite approved'…". Invited → "Waiting for the creator to answer." Accepted → "Agreement signed on" date (not in the future) + "Mark contracted" → toast "Contracted · N deliverables created". Later statuses → buttons for allowed moves (e.g. Draft submitted → "Draft approved" / "Changes requested"). Any error: "That move is not allowed now." | Status only moves through RPCs and allowed steps (D-38). |
| "Drop creator" | Asks "Drop this creator? It is logged." → Drop / Cancel. Not after Posted. | Dispute log (D-38). |
| Samples for the brand | Up to 3 images. "Images only, no face before contract. Metadata is removed and 'Mira.' is added on upload." Trash icon deletes (confirm). Errors: "Images up to 10 MB.", "Use a JPG, PNG or WebP image." | Anti-bypass watermark + no EXIF (D-37). |
| Terms form | Creator fee (PKR), Post by, Deliverables (e.g. "1 reel + 3 stories" — deliverables are made from this on contract), Promo code (A–Z, 0–9, -), Brief for this creator (shown with the invite), Mira only notes. Save. | |
| Dates | Brand decided, Invited, Answered, Agreement signed. | Audit. |

### Overview tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Brief card | The wizard's brief fields (read only). Empty: "No brief details yet." | |
| Project card | Status dropdown (Draft · Active · On hold · Completed · Cancelled), "Visible to brand" switch (off for new projects unless "Show to brand" was ticked in New project) (toasts "Brand can see this project" / "Hidden from brand"), Owner, Start, Due, Channel `# slug`. | Brand sees only visible projects. |
| "Mira only" card | Creator fee budget (PKR), Agency fee % (0–100), Minimum fee (PKR), Internal notes. "Brands never see these fields." | Fees + notes are not readable by brands (D-35). |

### Deliverables tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| List / Calendar toggle | Calendar is the default for SMM. Calendar: month grid from 640px, day list on phones; coloured dot per status; unscheduled items listed apart. | SMM content calendar. |
| "Add deliverable" | Dialog: Title, Kind (Reel · Story set · Post · UGC video · Static design · Carousel · Caption · Page · Milestone · Other), Platform (None · Instagram · TikTok · YouTube · Facebook · Other), Scheduled for (date + time), Due date, Caption. | |
| Columns | Deliverable (title + kind · platform), Scheduled, Due, Version, Status. | |
| Empty | "No deliverables yet." | |

Deliverable statuses:
| Status | Meaning |
|---|---|
| Pending | Waiting for a draft. |
| Submitted / In review | A draft is in; Mira is checking. |
| Changes requested | Mira or the brand asked for changes. |
| Approved internal | Mira approved, not yet sent. |
| Sent to brand | The brand can see it and approve / request changes. |
| Approved brand | Brand approved; creator can post. |
| Published | Live (post link added). |
| Cancelled | Not happening. |

Deliverable drawer:
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Header | Status, kind · platform · version. | |
| Brand feedback | What the brand wrote on "Request changes". | Mira relays it (D-46). |
| Status dropdown | Only the allowed next steps (e.g. Pending → Submitted / In review / Approved by Mira / Cancelled). "Published" only once the post link is saved; "Sent to brand" only through its button. Database errors are shown as is ("add the post link before marking it published"). Toast "Status updated". | No jumps (D-38). |
| "Send to brand" | Only enabled when a "Watermarked preview" or "Final" file exists. If one of them is a Drive link, the tick "This video link is from Mira's own Drive (D-14)" is required. Hint: "Add a watermarked preview or final file (videos: a link from Mira's own Drive) before sending." | Brands only see preview/final files (D-35); videos from Mira's Drive only (D-14). |
| Files tab | Add file form + versions list. | |
| Add file form | Source: "Drive link" or "Image / PDF". Drive link must be https drive.google.com / docs.google.com ("Paste a Google Drive link (https://drive.google.com/…)."). File: JPG/PNG/WebP/PDF ≤10 MB ("Files must be 10 MB or less.", "Only JPG, PNG, WebP or PDF. Videos go on Google Drive."). Kind: Draft · Final · Watermarked preview · Thumbnail. Version number. Note. "Add file". | D-14, Rule 10. Type is read from the file bytes, not the name. Images are re-encoded (no EXIF); watermarked previews get "MIRA PREVIEW" stamped. PDFs are rewritten without author / creator / title / XMP metadata ("Mira Creators"). Title / caption naming a creator of the project → warning "This text may name a creator" → "Edit the text" / "Save anyway". |
| File list | "v1 · Draft · file name", image preview / "Open PDF" / Drive "Preview" + "Open in Drive". Trash icon removes (confirm). | |
| Details tab | Same form as Add deliverable. Save. | |
| Feedback tab | "Feedback for the creator" (creator sees it on their task; brands never) — only on creator deliverables. "Internal feedback" (Mira only). | D-39. |

### Files tab

All files of all deliverables, as cards with the deliverable title. Empty: "No files yet. Add them from a deliverable."

### Reports tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "New report" | Title, Period start, Period end → "Create report". | D-08: manual reports. |
| List | Report, Period, Status (Draft / Published), Published date. Empty "No reports for this project yet." | |
| Report editor | "← All reports", Draft/Published chip. Published = locked: "Unpublish to edit. The brand keeps seeing it until then." | D-43: published reports are frozen. |
| Report form | Title, Period, Summary, Highlights (one per line, up to 10), "Billed to the brand (as invoiced)": Creator fees + Mira fee, "Fill from project". "Save report". | Brand cost KPIs use only billed amounts (D-43). |
| Results card | "Add row", "Import CSV", "Template", "Export". | |
| Brand sees / Mira only | Left: Cost per view, ROAS, Cost per creator, Total views (billed). Right: Internal cost, Internal CPV, Internal ROAS, Billed − internal. | D-43. |
| Row dialog | Creator (code; "Brands see the code, never a name."), Label (when no creator), Platform, counts (views, reach, likes …), Promo revenue (PKR), Internal cost (PKR, Mira only), Notes. | |
| CSV import | "Choose a CSV file (max 2 MB)". Columns must match the template. Preview with row errors; nothing saved until every row is valid. Errors "The file is larger than 2 MB.", "Choose a .csv file." | Safe import (formula-safe export). |
| Screenshots | Upload JPEGs with captions (re-encoded, no EXIF). Delete icon (confirm). | |
| Publish bar | "Preview" (exact brand view in a drawer), "Publish" → "Publish this report? A PDF is made from exactly what the brand will see and stored…" → Publish. "Delete draft" (confirm). "Unpublish" (published only, confirm). Title, summary, highlights and row labels naming a creator of the project show the "This text may name a creator" warning before saving. | The DB refuses to publish without the PDF. |

### Activity tab

Timeline of the project: stage changes, shortlist shared, creator approved/passed/invited/accepted/declined, drafts, content sent/approved/changes, reports, invoices, payouts.
Brands see an allow-listed version of this (no actor names) (D-46).

### Money tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Stat cards | Invoiced · Received · Creator fees billed · Margin (Mira fee). Issued invoices only. | Margin = Mira fee. |
| Invoices list | Same as Money → Invoices, fixed to this project. | |
| Creator payouts | Same as Money → Payouts, for this project. | |

---

## Brands & leads

Route: `/app/admin/brands?tab=leads|brands`.

### Leads tab

Purpose: the sales pipeline. Leads come from `/brief`, from locked-service requests, and (later) other sources.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Status filter | All · New · Contacted · Demo booked · Proposal sent · Won · Lost. | Pipeline. |
| Source filter | Any · Website brief · Locked service · Creator referral · WhatsApp · Manual. | |
| Service filter | Any · the 7 services. | |
| "New lead" | Drawer: Source (WhatsApp · Manual), Name, Company, Phone / WhatsApp, Email (one of the two is required), City, Service, What they asked for, Next follow-up → "Add lead". Toast "Lead added"; the lead opens. | For leads that came by WhatsApp or phone. |
| Columns | Lead (brand or name + name), Service, Status, Follow-up, Received. | |
| Empty | "No leads yet." / "No leads match these filters." | |

Lead drawer:
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Header | Status · source · "2 hours ago". | |
| Details | Name, Brand, WhatsApp (wa.me link), Email (mailto), City, Service, Budget, Launch, Page (URL it came from), UTM. | |
| Message | What they wrote, as plain text. | |
| "Convert to brand" | Creates a brand from the lead (status "Lead") and links it. Toast `Brand "X" created`. After: "Linked to a brand (Lead). Open it under the Brands tab." + "Set brand active". | D-33. One brand per lead. |
| Status | The 7 statuses above. | |
| Next follow-up | Date. Shows on Home when due. | |
| Notes | Up to 4,000 chars. | |
| Save | Only when something changed. Toast "Lead saved". The drawer closes once saved (stays open with the edits on an error). | Admin can change only status / follow-up / notes, never what they submitted (D-29). |

Lead statuses: New (just in) · Contacted · Demo booked · Proposal sent · Won (became a client; set automatically when a requested service turns Active, D-34) · Lost.

### Brands tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Search | "Search name or city" (in the DB). | |
| Status filter | All · Lead · Active · Paused · Ended. | |
| "New brand" | Dialog with the brand form (below). Toast "Brand created"; the drawer opens. | |
| Columns | Brand (logo + name), Industry, City, Active services, Status. | |

Brand statuses: Lead (prospect) · Active (client) · Paused · Ended (hidden from the New project picker).

Brand drawer:
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Logo row | Logo, status, industry · city. "Upload logo" (PNG/JPG/WebP, under 2 MB: "Logo must be under 2 MB."). "Message" → Inbox thread. | |
| Profile tab | Brand name, Industry (— · Lawn · Pret · Skincare · Other), City, Website (https), Instagram (https), Status. Save. | |
| Members tab | "Add member" (prefilled from the brand's lead when there are no members yet) → Full name, Login email, Role in the brand (Member · Owner) → "Create login" → temp password dialog. List: name, status, email · Owner/Member · "has not changed temp password", "Reset password", "Suspend" / "Reactivate", "Remove" (confirm; a member left with no brand is suspended). | Admin creates logins (D-11, D-31). Brand Team page is read only. |
| Notes tab | Internal notes (8,000). "Admin only. Brands never see these." | D-31. |
| Projects tab | This brand's projects (paged), each opens the project. | |
| Invoices tab | This brand's invoices, same list as Money → Invoices. | |
| Services tab | One row per service with a status dropdown: Locked (no row) · Active · Paused · Ended. For non-active services: teaser text + "Edit teaser". | D-07 locked upsell cards. Active closes open demo leads as Won (D-34). |
| Teaser dialog | Headline (80), Body (240), "Show this teaser to the brand" switch, "Save teaser". Empty = default copy. | Personal upsell text. No prices (Rule 11). |

Temp password dialog (after Create login / Reset password):
- Shows email + hidden password (eye button to show).
- "Copy login details" copies login URL + email + password. Then "I've copied it".
- Closing without copying warns: "You have not used Copy. Once closed, this password cannot be shown again." → "Close anyway" / "Go back".
- The password is never stored (D-31). Send it on WhatsApp.
- Error on create: "Could not create the login. Check the details and try again." (e.g. email already used).

"Reset password" (members and creators): "Reset password? X can no longer log in with the old password…" → Cancel / Reset → new temp password dialog. Error: "Could not reset the password. Try again."

"Suspend" (members here, creators in the creator drawer): confirm → the login is cut at once, even on a phone already signed in (sessions are deleted and every table / RPC / file checks the account is active). "Reactivate" works only on a suspended account.

Mobile (390px): tabs at top; drawers become bottom sheets (90% height).

---

## Creators

Route: `/app/admin/creators?tab=applications|creators`.

### Applications tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Status filter | All · New · Reviewing · Accepted · Rejected. | |
| Columns | Creator (name + @handle · city), Followers, Status, Applied. | |
| Empty | "No applications yet." / "No applications with this status." | |

Application drawer:
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Header | Status + "Applied 3 days ago". | |
| Details | City, Instagram / TikTok (links), Followers, Niches (chips), WhatsApp (wa.me), Email. | Vetting. |
| Accept box | "City for the creator code": Lahore · Karachi · Islamabad · Rawalpindi · Faisalabad · "<their city> (code XX)". Hint "Accepting creates the creator profile, not a login." "Accept as creator" → toast "Creator added". After: "Accepted. Find them under the Creators tab; use 'Create login' there when ready." | D-33: accept never makes a login. Code e.g. LH-08 never changes. |
| Status + Notes + Save | Change status / notes. Toast "Application saved". | |

### Creators tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Search | "Search code or city". | |
| Filters | City (5 cities) · Niche (Lawn, Pret, Skincare, Makeup, Grwm, Ugc, Lifestyle, Food) · Tier (Nano, Micro, Macro) · Platform (Instagram, TikTok, YouTube, Facebook, Other) · Status (Applicant, Active, Paused, Blocked) · Vetted (any / Vetted / Not vetted). "Clear filters". | |
| "Add creator" | Pick city → "Add creator" → toast "Creator LH-09 added". "The creator code comes from the city and never changes." | Codes per city (D-06). |
| Columns | Code (+ tick if vetted), City, Niches, Followers, ER, Status. | Admin sees exact ER. |

Creator statuses: Applicant · Active (can be added to campaigns) · Paused · Blocked.

Creator drawer (title "Creator LH-07"):
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Login row | No login: "Create login" (name + email prefilled from Private). Has login: "Has a login", "Message", "Reset password". | D-11. |
| "Visible to brands" card | City ("Changing it does not change the code."), Status, Niches, Platforms, Tier, Follower range, Engagement rate (%), Audience women (%), Audience top cities, Content styles, "Vetted by Mira" switch. Note: "Shown to a brand only when this creator is on their shortlist. No name, handle or contact here." | D-37. Brands see ER only as a band. |
| "Private — admin only" card | Legal name, Phone / WhatsApp, Email, Instagram handle, TikTok handle, YouTube link, IG / TikTok / YouTube followers, Payout method (— · JazzCash · Easypaisa · Bank · Payoneer), Account title, Account / IBAN / number, Bank, CNIC last 4. The row is made with every new creator. Below it, "Rate card": Reel, Story set, Post, UGC video (PKR); the creator sees it read only. Login row: "Suspend" / "Reactivate". | Never shown to brands (Rule 1). The creator can read it and edit only contact + payout (D-31). |
| "Mira only" card | Rating 1–5, Admin notes. "Never shown to brands or to the creator." | D-32. |

---

## Other project lists

- **Social media** `/app/admin/social` — only SMM projects; button "New SMM project".
- **UGC orders** `/app/admin/ugc` — only UGC; "New UGC order".
- **Tech projects** `/app/admin/tech` — AI automation, Shopify, Web, App; "New tech project"; service filter shows these 4.
Same columns, filters and wizard as Campaigns.

---

## Reports

Route: `/app/admin/reports`.
Every report, newest first: Report (title + brand · project), Period, Status. Click → the project's Reports tab with that report open.
Text: "Create reports from a project's Reports tab." Empty: "No reports yet."

---

## Money

Route: `/app/admin/money`. Title "Invoices & payouts". Tabs Invoices · Payouts (tab is not kept in the URL).

### Invoices tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Status filter | All statuses · Draft · Unpaid · Overdue · Part paid · Paid · Void. | |
| Brand filter | Searchable. | |
| "New invoice" | Brand, Project ("No project (retainer / other)" or a project; "Needed to add creator-fee lines automatically.") → "Create draft". "Starts as a draft. Creator fees and the Mira fee are separate lines." | Rule 8. |
| Columns | Invoice (number or "Draft" + brand · project), Due, Total, Balance, Status (+ "Overdue"). | |

Invoice statuses: Draft (editable, brand can't see) · Unpaid ("sent") · Part paid · Paid · Void (cancelled; number kept, never reused). "Overdue" = Unpaid/Part paid past the due date (Pakistan date).

Invoice drawer — Draft:
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Lines | "Line per creator" / "One total line" (needs a project): adds creator fees of contracted creators ("Creator fee — LH-07"). Toast "N lines added" or "No contracted creators with a fee to add." Trash per line. | Creator fees separate (D-04). Codes, not names. |
| Add line | Kind (Service · Creator fee · Expense · Other), Description ("no creator names"), Qty, Price (PKR). Errors "Add a description.", "Enter the price in PKR.", "Quantity must be above 0." | |
| Totals | Creator fees, Mira fee (or "Mira fee (override)"), Other, Discount, Total. | Computed in the DB (D-45). |
| Discount (PKR) | Error "The discount is larger than the invoice." | |
| Mira fee override (PKR) | Empty = 20% of creator fees, minimum PKR 20,000. | D-04, D-45. |
| Override reason (Mira only) | Required with an override: "Give a reason for the Mira fee override." | D-45. |
| Notes on the invoice | "The brand sees these." | |
| Internal notes | Mira only. | |
| Save · Issue · Delete draft | Issue opens: Issue date, Due date (default +7 days), "Total X (creator fees Y + Mira fee Z)", "Issue invoice". Toast "Issued MIRA-2026-0001" or "…The PDF failed: use 'Create PDF'." Delete asks to confirm. A line description naming a creator of the project shows the "This text may name a creator" warning. | Gap-free number, locked after issue (D-45). |

Mira fee examples (20%, min 20,000, D-04):
- Creator fees 1,00,000 → Mira fee 20,000 → total 1,20,000.
- Creator fees 60,000 → 20% is 12,000 → minimum applies → Mira fee 20,000 → total 80,000.
- No creator fee lines → Mira fee 0.

Invoice drawer — Issued:
| What it is | What it shows / does | Why it exists |
|---|---|---|
| PDF card | Number, issue/due dates, "Open PDF" or "Create PDF". | Stored PDF matches the invoice. |
| Payments | List with method, date, reference, proof link, "Void: reason" chip. "Void" on a payment → reason (≥3 chars) → "Void payment". | Never deleted (D-45). |
| Record payment | Amount (PKR), Method (Bank transfer · JazzCash · EasyPaisa · Payoneer · Cash · Other), Received on, Reference, Note (Mira only), Proof (image/PDF ≤10 MB). "Record payment". Errors "Enter the amount in PKR.", "Pick the date received.", "The proof is larger than 10 MB.", "Proof must be an image or PDF." | Status becomes Part paid / Paid. |
| Internal notes | Shown if any. | |
| Change this invoice | "Issued invoices are locked. Void it (kept in history) and, if needed, start a corrected copy." Buttons "Void + new draft" and "Void" (disabled if any payment counts: "Void its payments first."). Reason dialog: "The brand sees it as void. The number is never reused." | D-45. |

### Payouts tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Stat cards | Owed to creators · Paid this month. | |
| Status filter | To pay · Paid · Cancelled · All. | |
| "New payout" | Creator, Amount, Due date, Note. "Campaign payouts are created automatically when a creator posts. Use this for anything else." | |
| Columns | Creator (code + brand · project), Amount, Due / paid, Status (+ cancel reason, proof link), Actions. | Codes, not names. |
| Empty | "Nothing to pay. Payouts appear when a creator posts." | Auto payout, due in 7 days (D-45). |
| "Mark paid" | Drawer "Pay LH-07 · PKR 25,000": "Send to · Mira only" (name, method, account fields, phone) or "No payout details saved for this creator. Ask them to add them under Media kit → Private." D-18 warning if the brand paid under 50% or no invoice: "…Mira's policy is to pay creators after at least 50%. You can still mark it paid." Method, Paid on (not future), Reference, Proof. "The creator sees 'Paid' with the date, method and the proof if you add one." | D-18 is a warning only (D-45). |
| "Cancel" | Reason → "Cancel payout". "It stays in the history (and on the creator's list as cancelled)…" | Never deleted (D-45). |

Payout statuses: Pending · Scheduled · Paid · Failed · Cancelled.

---

## Settings

Route: `/app/admin/settings?tab=accounts|billing`.

### Pending accounts

People who signed up themselves (`/signup`).
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Columns | Account (name + email), Role (Brand / Creator), Phone, Signed up, Actions. | |
| "Reject" | Confirm, then sets the account to suspended. Toast "Account rejected". Approve and Reject close only once saved; errors show in the dialog. | They see "Account suspended". |
| "Approve" | Brand: pick the brand ("No brand yet? Create it under Brands & leads first."; error "Pick the brand this person belongs to."). Creator: pick an unlinked creator profile or "Create a new creator profile" + City ("Sets the creator code."). Toast "Account approved". | Links the login to a brand / creator (Rule 1). |
| Empty | "No accounts waiting." | |

### Billing

Bank, Account title, Account number, IBAN, JazzCash number, JazzCash account name, EasyPaisa number, Payment note ("e.g. 50% advance before creators are confirmed."). Save → "Billing details saved".
Copied onto each invoice when issued ("Each invoice keeps the details it was issued with.") (D-45).

---

## Profile

Route: `/app/admin/profile`. Same page as brands and creators: Your details (Name, Phone), Change password (asks the current password), Theme.

---

## What admin cannot do in the app (by design)

- See brand↔creator messages: they don't exist (Rule 1).
- Edit what a lead or applicant submitted (D-29).
- Edit an issued invoice, delete a payment or payout (D-45).
- Move a campaign creator to any status it likes: only allowed steps (D-38).
- Delete a project that has creators (D-38).
