# Guide: creator

Who reads this: the founder and anyone testing the creator side.
Routes start with `/app/creator`. Only role "creator" (active, linked to a creator profile) gets in. Anyone else is sent to their own home.
"D-xx" = `docs/context/06-decisions-log.md`. "Rule n" = hard rule in `CLAUDE.md`.

The big rules for this role:
- A creator works only with Mira. There is no thread with a brand and no brand staff names (Rule 1, D-41).
- A creator sees the brand name and the brief (they post for that brand), their own fee — never the Mira fee, brand invoices, other creators or brand feedback word for word (D-35, D-39).
- Brands see the creator as a code (e.g. LH-07) (D-06).

Contents
- [The shell](#shell)
- [My work (home)](#my-work)
- [Tasks](#tasks) · [Task page](#task-page) · [Upload draft](#upload-draft)
- [Invites](#invites)
- [Payments](#payments)
- [Media kit](#media-kit)
- [Profile & rates](#profile)
- [Messages](#messages)
- [Announcements](#announcements)
- [What a creator can never see](#never)

Every list has a loading skeleton, an error card with "Try again", and "Load more" (30 a page; on phones it loads by itself) (Rule 13).

---

## Shell

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Rail (≥1024px) | "M." tile, Home, Messages icon (unread badge), bell, avatar menu. | D-28. |
| Sidebar menu | My work · Tasks · Invites (badge) · Payments · Media kit · Profile & rates · Messages (badge). | `src/app/nav.ts`. |
| Bell | Notifications drawer (60 s check). "Mark all read". Empty: "You're all caught up." | D-10, D-46. |
| Notifications a creator gets | "New campaign invite" · "Your content was approved" · "Changes requested" · "Payment sent" · "New message from Mira team". | |
| Avatar menu | Name + "Creator", Profile, Install app, Log out. On phones it also has Media kit and Profile & rates. | |

Tablet (640–1023px): menu button opens the sidebar drawer.
Mobile (390px): bottom tabs Home · Tasks · Invites · Payments · Messages. Top bar has the bell and the avatar (Media kit and Profile & rates live in the avatar menu).

---

## My work

Route: `/app/creator`. Menu label "My work".
Purpose: the one task to do next, new invites, money, media kit.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Date + greeting | "Tuesday, 9 December", "Hi, Ayesha." | |
| Install card | "Install app" or iPhone steps. Hide = 14 days. | PWA (D-47). |
| "Your task" card | The campaign to look at first (changes needed first, then earliest post date): "YOUR TASK · Brand", due badge ("Draft due today", "Draft due in 3 days", "Draft 2 days late"), project title, deliverables · platforms, tiles Post date / Your fee ("To be confirmed" if empty), Promo code + "Copy". Buttons "Upload draft" (when something can be uploaded) or "Open task", and "Brief" (dialog "Brief · <project>" + "Open the full task"). Empty: "No task right now. New invites show below." | Phone-first daily view. |
| "New invites" | Up to 3 open invites: project · brand, fee (green), deliverables · post by date. "Accept" / "Decline" (confirm), "Read the full brief" → Invites. "See all". Empty: "No new invites. Mira will send them here." | D-38. |
| "Payments" card | Pending (fees from contract until paid) "After posting", Paid this month ("From your first payout" / "Paid by Mira"), list of campaigns with fee owed, "Paid to: JazzCash ••• 4821" or link "Add your payout details". | Your fee only (Rule 8). |
| "Your media kit" card | "A public page with your niche and stats. Brands book you through Mira." Copy link + "Edit", or "Set up your share link". | D-40. |

Mobile (390px): one column: install, task, invites, then payments and media kit.

---

## Tasks

Route: `/app/creator/tasks`. Title "Tasks".
Campaigns from the contract on.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "Active · N" | Contracted → draft approved. | |
| "Done · N" | Posted, reported, paid. | |
| Row | Project title, brand · deliverables, a due badge (open work) or status badge, "1 of 3 live". Click → task page. | |
| Empty | "No tasks yet. Accepted invites show here once the agreement is signed." | Contract first (D-38). |

## Task page

Route: `/app/creator/tasks/:ccId`.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Breadcrumb | Tasks › project. | |
| Header | Project, brand · deliverables. | |
| Tiles | Post date, Your fee, Promo code + "Copy" (toast "Promo code copied"; on failure "Could not copy. Press and hold to copy instead."). | |
| "Deliverables" checklist | One row per deliverable (e.g. "LH-07 · Reel"): tick when live, kind · platform · due date, status badge. Empty: "Mira is setting up your deliverables. They will show here." | Made when Mira marks you contracted. |
| "Feedback from Mira" | Mira's note when changes are needed. | Mira rewrites brand feedback (D-39). |
| "Approved caption" | Shown once you may post. | |
| "Upload draft" / "Upload new version" | Opens [Upload draft](#upload-draft). Only while a draft is due or changes are needed. | |
| "Add post link" | Only after brand approval ("Approved · post it"). Hint "Post it first, then paste the link of the live post." Placeholder `https://www.instagram.com/reel/…`. "Save post link" → toast "Post link saved". Then "Your live post" + "Change link". | |
| Post link errors | "Paste the https link of your live Instagram, TikTok, YouTube or Facebook post." · "Could not save the link. Check it and try again." | Same hosts the DB accepts. |
| "Your versions · N" | Fold-out list: v1, v2… with time, "Open drive video" / "Open image" / "Open pdf", your note. | |
| "Brief" | Brief rows for creators (product, goal, audience, cities, platforms, launch date, do's, don'ts, video length, hooks) + "Notes for you". Empty: "Mira will add the brief here soon". | Budget fields are removed by the DB. |
| Not found | "Task not found." (also before contract). | |

Task status labels (what the badge says):
| Badge | Meaning |
|---|---|
| Draft due | Waiting for your draft. |
| With Mira | Mira is checking. |
| Changes needed | Mira (or the brand through Mira) asked for changes. |
| With the brand | Mira sent it to the brand. |
| Approved · post it | Brand approved. Post, then add the link. |
| Live | Post link saved. |

## Upload draft

Dialog "Upload draft · <title>", "Version N. Only Mira sees your draft."
| What it is | What it shows / does | Why it exists |
|---|---|---|
| Type switch | "Video (Drive link)" (default) · "Image or PDF" (default for posts). | Videos never go to Supabase (Rule 10, D-14). |
| Drive steps | 1. Upload to your Google Drive. 2. Share → "Anyone with the link". 3. Copy link and paste. | |
| "Google Drive link" | Placeholder `https://drive.google.com/file/d/…`. Live preview below; "If the preview asks for access, change sharing to 'Anyone with the link'." | |
| Drive errors | "Paste a Google Drive link (https://drive.google.com/…)." · "Use the link of one file, not a folder." | |
| "Image or PDF" | "JPG, PNG, WebP or PDF, up to 10 MB." Progress bar while uploading. | Type read from file bytes. |
| File errors | "Choose a file first." · "That file is over 10 MB. Videos go through Google Drive." · "Use a JPG, PNG, WebP image or a PDF." (e.g. a video renamed .png) · "This deliverable is not waiting for a draft any more." · "Could not send your draft. Check your connection and try again." | |
| "Note for Mira (optional)" | Up to 1,000 chars ("Keep the note under 1000 characters."). | |
| "Send draft" | Toast "Draft sent to Mira". Status → With Mira. Mira is notified. | |

---

## Invites

Route: `/app/creator/invites`. Title "Invites".

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "Waiting for your answer · N" | Invite cards. Empty: "You have answered every invite." | |
| Invite card | Brand logo/letter, project, brand, Your fee, Deliverables, Post by, Promo code, brief rows, "Notes for you". | Only your part of the brief. |
| "Accept" | Toast "Accepted. Mira will send the agreement." | D-38: agreement before work. |
| "Decline" | Dialog "Decline this invite?" "Mira will offer the spot to another creator. This cannot be undone." → "Keep it" / "Decline". Toast "Declined". | |
| Error | "Could not save your answer. Try again." | |
| "Your campaigns" | Answered and later campaigns: project, brand, status. | |
| Empty | "No invites yet. Mira will send them here." | |

Hidden: other creators on the campaign, the brand's decision, Mira fee, budget, brand contacts.

---

## Payments

Route: `/app/creator/payments`. Title "Payments".
| What it is | What it shows / does | Why it exists |
|---|---|---|
| "Payments" card | Same as on My work. | |
| "Payouts" card | Each payout: project, amount, status, "Paid 12 Dec · JazzCash" (+ proof link) or "Expected by 19 Dec", cancelled ones with their status. Empty: "Your payouts will show here once your posts are live." | A payout is made when you post (due in 7 days) (D-45). |

Hidden: what the brand paid, invoices, the Mira fee, D-18 warnings.

---

## Media kit

Route: `/app/creator/media-kit`. Title "Media kit".
Empty when no profile: "Mira is still setting up your creator profile."

| What it is | What it shows / does | Why it exists |
|---|---|---|
| "What brands see" | "Brands see you as Creator LH-07. Your name, handles and contact details stay with Mira." City, Niches, Content styles, Platforms, Tier, Followers (range), Engagement, Women %. "Followers, tier and engagement are checked by Mira. Message Mira to update them." | D-37. |
| "Edit your profile" | City, Niches (checkboxes: Lawn, Pret, Skincare, Makeup, Grwm, Ugc, Lifestyle, Food + any you have), Content styles ("Separate with commas, e.g. try-on, GRWM, tutorial"). "Save" → "Saved". | |
| "Share my media kit" | "A public page with your niche and stats. It never shows your Mira code, campaigns or brands. Phone or email show only if you type them below." | D-40. |
| "Public link on" switch | On → link shown with "Copy", "Preview", "New link". Toast "Share link is on". | |
| Optional fields | "Name on the page", "One line about you", "Contact" ("Only if you want brands to reach you directly, e.g. an email."). | Creator's own choice (D-40). |
| "Show on the page" | City, Niches, Content styles, Platforms, Tier, Followers, Engagement, Audience. | |
| "New link" | "Make a new link?" "The old link stops working at once…" → "Keep it" / make new. Toast "New link made. The old one no longer works." | |
| "Private" | "Only you and Mira see this. Never brands." Instagram / TikTok / YouTube (read only; "Message Mira to change your handles."). WhatsApp number (Mira uses it for payouts and coordination), Email, Payout method (Not set · JazzCash · Easypaisa · Bank · Payoneer), Account title, Account / wallet number, Bank (if bank transfer). "Save private details". | D-31: creator edits contact + payout only. |
| Private row | Made automatically with every creator profile, so the form is always there. | |

The public page lives at `/kit/:token` (see website guide).

---

## Profile

Route: `/app/creator/profile`. Title "Profile & rates".
| What it is | What it shows / does | Why it exists |
|---|---|---|
| "Your details" | Name, Phone ("For your Mira login account."). "Save" → "Profile saved". | |
| "Change password" | Current password, New password ("At least 8 characters"), Repeat new password → "Password changed". Wrong current password: "Your current password is wrong." | Rule 9. |
| "Theme" | Dark / Light. | |
| "Your rates" | Read only: Reel, Story set, Post, UGC video in PKR (or "Not set"). "Message Mira to change your rates." | Mira sets the rate card (D-32). |

---

## Announcements

Route: `/app/creator/announcements` and `/app/creator/announcements/:id`. In the menu on desktop; on phones in the avatar menu.
Purpose: news from Mira (Twitter-style feed). Every reply is a private conversation with Mira.

| What it is | What it shows / does | Why it exists |
|---|---|---|
| Feed | Posts from "Mira team": pinned first ("Pinned"), then newest. Text, optional image, optional link card. "New" on posts you had not seen; opening the feed marks the loaded posts as seen. | One place for Mira news (D-51). |
| Who sees a post | Only posts for your audience (all creators or everyone, optionally only some cities / niches). Drafts, unpublished and expired posts never show. The database decides, not the screen. | D-51. |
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

Route: `/app/creator/messages` — opens the "Mira team" conversation.
Same as the brand: 4,000 chars, 20 per minute, 5 images/PDFs ≤10 MB; contact details masked to "[hidden by Mira]" with "Contact details hidden" and the one-time notice; files named "Image 1" / "Document 1"; only Mira's links clickable; 15 s refresh in the open thread (Rule 5, D-41).
No thread with a brand exists (Rule 1).

---

<a id="never"></a>
## What a creator can never see

| Thing | Why |
|---|---|
| Mira fee, agency %, budgets, invoices, what the brand paid | D-35, D-45. |
| Brand staff names, emails, phones; brand team | Rule 1. |
| Other creators on a campaign | Privacy. |
| Internal feedback and admin notes, rating | D-32, D-39. |
| Brand's exact words of feedback (Mira writes "Feedback from Mira") | D-39. |
| Reports | Brand-only (D-43). |
