# Guide: brand (client)

Who reads this: the founder and anyone testing the brand side.
Routes start with `/app/brand`. Only role "brand" (active, linked to a brand) gets in. Anyone else is sent to their own home.
"D-xx" = `docs/context/06-decisions-log.md`. "Rule n" = hard rule in `CLAUDE.md`.

The big rule for this role: **a brand never learns who a creator is.**
- It sees creator codes (LH-07). Never names, handles, phone, email, user ids or links (Rule 1, D-06, D-37).
- Creator data comes only from the `brand_shortlist` RPC. RLS blocks the creator tables.
- It cannot message a creator. There is one thread only: with the "Mira team" (D-41).

Contents
- [The shell](#shell)
- [Home](#home)
- [Approvals](#approvals)
- [Campaigns](#campaigns) · [Campaign page](#campaign-page)
- [Reports](#reports) · [Report page](#report-page)
- [Content library](#content-library)
- [Invoices](#invoices) · [Invoice page](#invoice-page)
- [Services](#services)
- [Team](#team)
- [Messages](#messages)
- [Announcements](#announcements)
- [Profile](#profile)
- [What a brand can never see](#never)

Every list has a loading skeleton, an error card with "Try again", and "Load more" (30 a page; on phones it loads by itself) (Rule 13, D-42).

---

## Shell

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Rail (≥1024px) | "M." tile, Home, Messages icon (unread badge), bell, avatar menu. | Same layout as admin (D-28). |
| Sidebar menu | Home · Approvals (badge) · Campaigns · Reports · Content library · Invoices · Services · Team · Messages. | `src/app/nav.ts`. |
| Approvals badge | Creators waiting for your yes / no plus drafts waiting for your review. | |
| Bell | Notifications drawer, checks every 60 s. "Mark all read". Empty: "You're all caught up." | D-10, D-46. |
| Avatar menu | Name + "Brand", Profile, Install app (Chrome/Edge), Log out. | |
| Notifications a brand gets | "N creators need your approval" · "Content ready for your review" · "New report: …" · "New invoice MIRA-…" · "New message from Mira team". | No creator names in any text (D-46). |
| "New version available." bar | "Later" / "Refresh". | PWA update (D-47). |

Tablet (640–1023px): a menu button opens the sidebar as a drawer.
Mobile (390px):
- Bottom tabs: Home · Approvals · Reports · Invoices · Messages.
- Top bar: the bell and a menu button. The drawer holds the full menu, the account menu and the theme toggle.

---

## Home

Route: `/app/brand`.
Purpose: what needs the brand today.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Date + greeting | "Tuesday, 9 December", "Hi, Sara." | |
| Install card | "Install app" (Chrome/Edge) or iPhone steps (Share → Add to Home Screen). Hide = 14 days. | PWA (D-47). |
| "Needs your action" card | One row per campaign: "3 creators to approve" (→ Approvals › Creators) and "2 drafts to review" (→ Approvals › Drafts). Empty: "Nothing waiting for you. You are all caught up." Error: "Could not load what needs your action." | One tap to act. |
| "Active projects" card | Up to 6 active, visible projects: title, service, stage, progress bar, "Due …". "See all" → Campaigns. Empty: "No active projects right now." | Only projects Mira made visible. |
| "Latest report" card | Newest published report → report page. Empty: "Your first report will show here." | |
| "Invoices" card | Unpaid balance in PKR, "2 unpaid · 1 overdue" (red when overdue) → Invoices. Empty: "No unpaid invoices." | |
| "Your services" panel | "Active" list (or "No active services yet.") and "Available for you" — up to 3 locked teasers. See [Services](#services). | Upsell (D-07). |

Hidden: other brands, hidden or draft-only data Mira keeps internal (fee %, budget, notes) (D-35).
Mobile (390px): one column; "Your services" comes last, under the other cards.

---

## Approvals

Route: `/app/brand/approvals?tab=creators|drafts|approved&project=<id>`.
Tabs show counts: "Creators · 3", "Drafts · 2", "Approved · 5".
From 1024px the "Your services" panel is on the right; below that it is hidden.

### Creators tab

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Heading (≥640px) | "Approvals › <Campaign> shortlist", "2 of 5 picked", "Choose your creators" + "Every creator below was checked for real engagement. Handles and contact details stay with Mira; you see them when posts go live." | Sets expectations (D-37). |
| Campaign dropdown | Only when more than one campaign has a shortlist. Options "<Campaign> · 3 to decide". | |
| Creator card (grid) | 3 sample images ("Mira." watermark; grey box when fewer), "Creator LH-07", niches · city, Followers (range like "25k–40k"), Engagement (band), Women (%), deliverables · creator fee (PKR). | Only `brand_shortlist` columns (Rule 1). |
| "Approve" / "Pass" | Saves at once (optimistic). Card shows "Approved ✓" or "Passed". Error toast: "Could not save your choice. Try again." | Brand decides, Mira invites (D-38). |
| "Undo" | Next to Approved / Passed until Mira invites. | Mistakes happen. |
| After Mira acts | Badge with the brand label + "Mira takes it from here." | |
| Empty (no shortlist) | "Nothing to approve. Mira will share a shortlist here when it is ready." | |
| Empty (shortlist, no cards) | "No creators on this shortlist yet." | |

Brand labels (badge text):
| Label | Meaning |
|---|---|
| Waiting for you | Shared; your decision needed. |
| Approved / Passed | Your choice. |
| Invited | Mira asked the creator. |
| Confirmed | Creator accepted. |
| Not available | Creator declined. |
| Contracted | Signed with Mira. |
| Making content | Creator is working. |
| Draft in review | Mira is checking a draft. |
| Revising | Changes asked. |
| Draft approved | Ready to go. |
| Live | Posted. |
| Reported / Done | Report made / paid. |
| Not going ahead | Dropped. |

Hidden: names, handles, links, exact followers, exact engagement rate, audience details beyond women %, contacts, sample file names (D-06, D-37). Samples are re-encoded (no EXIF).

Mobile (390px):
- Heading becomes "3 creators need your yes" (or "All decided").
- Chips "To decide · 3", "Approved · 2", "All · 5" (filter in the DB).
- One big card at a time: swipe left/right or the arrow buttons; "2 of 5 · swipe for next".
- Buttons are large and full width.
- Empty: "You have decided on every creator." / "Nobody here yet."

### Drafts tab

Heading "Drafts to review". Only content Mira sent to you ("Sent to brand").
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Campaign name | Small line above each card. | |
| Review card | Title (e.g. "LH-07 · Reel"), kind · platform · scheduled date, status badge, newest file: image, PDF, or Drive "Watch" link. Caption. | Only preview / final files (D-35). Videos from Mira's Drive (D-14). |
| "Approve" | Toast "Approved". Card leaves the list. Mira is notified. | |
| "Request changes" | Dialog "Request changes" → "What should change?" (required, 2,000 chars) → "Send to Mira". Toast "Sent to the Mira team". The draft goes back to "With Mira" and Mira is notified; the creator is not told until Mira writes feedback. Errors "Could not approve. Try again." / "Could not send. Try again." | Mira relays to the creator (D-39). |
| Empty | "No drafts waiting. Mira sends them here when they are ready." | |

### Approved tab

Heading "Approved content". Content with status Approved by brand or Published; shows "Your feedback" if you once asked for changes. Empty: "Approved drafts will show here."

---

## Campaigns

Route: `/app/brand/campaigns`. Title "Campaigns".
Cards for each visible project: title, service, stage, progress bar, due date. Click → campaign page.
Empty: "No campaigns or projects yet." Error: "Could not load your campaigns."

## Campaign page

Route: `/app/brand/campaigns/:id`.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Breadcrumb | Campaigns › `# slug`. | |
| Header | Title, service, status badge. | |
| Stage bar | Service stages, current one marked (read only). | Brand sees progress. |
| "Content for review" | Review cards (same as Drafts tab) for everything sent to you on this campaign. Empty: "Nothing to review yet." | |
| "Creators" card (influencer + UGC only) | "Creator LH-07", city · deliverables, status badge. Link "Shortlist" → Approvals. Empty: "Mira will add creators here." | Suggested, passed, declined and dropped creators are not listed. |
| Brief card | The brief fields Mira filled. | |
| "Activity" | Timeline of allow-listed events, no actor names. | D-46. |
| Not found | "Campaign not found." (also for a hidden or other brand's project). | RLS. |

Hidden: Mira-only fields (budget, agency fee %, minimum fee, internal notes), internal feedback, draft files, creator payouts (D-35, D-45).
Mobile (390px): one column; stage bar scrolls sideways.

---

## Reports

Route: `/app/brand/reports`. Title "Reports".
Columns: Report, Period, Published. Published reports only.
Empty: "No reports yet. They show here once a campaign is live."

## Report page

Route: `/app/brand/reports/:id`.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Breadcrumb | Reports › title. | |
| "Download PDF" | Downloads the PDF stored at publish. Error: "Could not download the PDF. Try again." | Same as the screen (D-43). |
| 9 KPI cards | Total views · Reach · Engagement rate · Cost per view · Promo code orders · ROAS · Cost per creator · Link clicks · Promo revenue. | D-43. |
| Cost note | "Costs use what you were billed: creator fees X + Mira fee Y = Z." or "Cost figures appear once the billed amounts are in." | Internal costs never shown. |
| Summary | Mira's text + highlights. | |
| "Views by creator" | Bar chart by code. | |
| "Per creator" table | Creator / post (code or label, post link when live), Platform, Views, Reach, Clicks, Orders, Revenue, Creator fee, CPV, ROAS. Empty: "No rows in this report." | Codes only. |
| Screenshots | Images with captions (re-encoded, no EXIF). | |
| Not found | "Report not found." (drafts too). | |

Hidden: draft reports, internal cost, internal CPV / ROAS, margin, row notes.

---

## Content library

Route: `/app/brand/library`. Title "Content library".
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Filters | Project (All projects …) · Platform (All platforms, Instagram, TikTok, YouTube, Facebook, Other) · Type (All types, Reel, Story set, Post, UGC video, Static design, Carousel, Caption, Page, Milestone, Other). Shown once something is approved. | |
| Card | Title, project · kind · platform, status, the final file (download) or the preview, "View the live post". | Finals are for the brand's own use. |
| Empty | "Approved content will show here." / "Nothing matches these filters." | |

---

## Invoices

Route: `/app/brand/invoices`. Title "Invoices".
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Status filter | All · Unpaid · Paid · Void. | |
| Columns | Invoice (number), Issued, Due, Total, Balance, Status (+ "Overdue"). | |
| Empty | "No invoices yet." / "No invoices match." | |

Draft invoices never show (D-45).

## Invoice page

Route: `/app/brand/invoices/:id`.
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Breadcrumb | Invoices › MIRA-2026-0001. | |
| Header | Number, status, "Issued …", "Due …". | |
| Lines | e.g. "Creator fee — LH-07", service lines. | Codes, never names. |
| Totals | Creator fees · Mira fee · Other · Discount (− PKR) · Total · Paid · Balance due. | Fees separate (Rule 8, D-04). |
| "Payments received" | Date, method, amount. | |
| "How to pay" | Bank, Account title, Account number, IBAN, JazzCash, EasyPaisa, payment note — as on the issue day. | D-45. |
| "Notes" | Invoice notes from Mira. | |
| "Download PDF" | Stored PDF. | |
| Not found | "Invoice not found." | |

Hidden: override reason, internal notes, payment notes and proofs, payouts to creators.

---

## Services

Route: `/app/brand/services`. Title "Services".
| What it is | What it shows / does | Why it exists |
|---|---|---|
| "With Mira" | Services with status Active, and Paused ones with a "Paused" badge. Empty: "No active services yet." | |
| "Available for you" | Every other service as a dashed "locked" card: headline + body (Mira's teaser, or default copy), button "Request a quote" ("See a demo" for AI automation). Cards with a custom teaser come first. | D-07 upsell. No prices (Rule 11). |
| Request dialog | Title = service name. "Mira will message you on WhatsApp to show you how it works. No commitment." Field "Anything we should know? (optional)", 1,000 chars ("Keep it under 1000 characters"). "Send request". | Creates a lead, source Locked service (D-34). |
| After sending | Toast "We'll message you within a day." Card: "Requested ✓ · We'll message you within a day". | |
| Sending again | Toast "Already requested. We'll message you within a day." No second lead. | One open request per service. |
| Error | "Could not send the request. Try again." | |

Note: Ended services show as locked cards again ("Request a quote").

---

## Team

Route: `/app/brand/team`. Title "Team".
Read-only list: avatar, name ("(you)" for yourself), "Since <date>", Owner / Member badge.
Text: "To add or remove someone, message the Mira team with their name and email."
Empty: "No team members yet." Only admin creates logins (D-11, D-31).

---

## Announcements

Route: `/app/brand/announcements` and `/app/brand/announcements/:id`. In the menu on desktop; on phones in the menu.
Purpose: news from Mira (Twitter-style feed). Every reply is a private conversation with Mira.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Feed | Posts from "Mira team": pinned first ("Pinned"), then newest. Text, optional image, optional link card. "New" on posts you had not seen; opening the feed marks the loaded posts as seen. | One place for Mira news (D-51). |
| Who sees a post | Only posts for your audience (all brands or everyone). Drafts, unpublished and expired posts never show. The database decides, not the screen. | D-51. |
| "Reply privately to Mira" | Opens the post with your own conversation under it. | |
| Your conversation | Only your replies and Mira's replies to you. You never see other people's replies, how many people replied, who replied, likes or names. | Rule 1, D-51. |
| Composer (sticky at the bottom) | 1,000 characters, shared 20-a-minute limit with Messages. Contact details (phones, emails, @handles, links) become "[hidden by Mira]". Errors: "You're sending too fast, wait a minute." · "That reply is too long (max 1,000 characters)." · "This announcement is no longer available." | Anti-bypass (D-41). |
| Links | Clickable only in Mira's post text and link card (open in a new tab, no referrer). Your own text is plain. | |
| Badge | "Announcements" count = unseen posts + Mira replies you have not read (60 s, only while the tab is visible). | Rule 5. |
| Home card | The newest unseen post or unread Mira reply, else the pinned post. Hidden when there is none. | |

Freshness: an open post checks for new replies every 15 s.
Mobile (390px): one column, composer sticks above the tab bar.

---

## Messages

Route: `/app/brand/messages` (opens straight into the "Mira team" conversation).
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Title | "Mira team". | No brand↔creator threads (Rule 1, D-41). |
| Messages | Day groups, "Load older" at the top. | |
| Composer | 4,000 chars, 20 per minute, up to 5 files (JPG/PNG/WebP/PDF, 10 MB each). Errors: "You're sending too fast, wait a minute." · "Only images (JPG, PNG, WebP) or PDFs up to 10 MB." · "Up to 5 files per message." | D-41. |
| Masking | Emails, links, @handles and Pakistani phone numbers become "[hidden by Mira]". Your message shows "Contact details hidden". The first time, a notice: "Contact details are hidden. Mira handles all coordination." | Anti-bypass (D-06, D-41). |
| Attachments | Named "Image 1" / "Document 1" (no file names). | File names can carry names. |
| Links | Only links in Mira's messages are clickable. | |

Freshness: open thread every 15 s; badge every 60 s (Rule 5).
Mobile (390px): full-screen conversation; composer sits above the keyboard.

---

## Profile

Route: `/app/brand/profile`.
| What it is | What it shows / does | Why it exists |
|---|---|---|
| "Your details" | Name ("Enter your name"), Phone ("For your Mira login account."). "Save" (only after a change). Toast "Profile saved". | |
| "Change password" | Current password, New password ("At least 8 characters"), Repeat new password. Wrong current password: "Your current password is wrong." Toast "Password changed". | Rule 9. |
| "Theme" | Dark / Light. Saved to your account. | D-28. |

---

<a id="never"></a>
## What a brand can never see

| Thing | Why |
|---|---|
| Creator names, handles, phone, email, user ids, media-kit links | Rule 1, D-06. |
| Exact follower count and exact engagement rate | Could identify a creator (D-37). |
| Suggested (not shared) creators | Mira's working list. |
| Draft files, internal feedback, original file names | D-35, D-39. |
| Mira fee %, budget, internal costs, margin, override reason | D-35, D-45. |
| Creator payouts and payout details | D-45. |
| Draft invoices and draft reports | D-43, D-45. |
| Other brands' data | RLS. |
