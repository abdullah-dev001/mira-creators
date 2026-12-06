# P13 — Notifications and activity

**Goal:** people know what needs them without realtime: in-app notifications + activity timeline.

**Read:** `schema.md` **0012_notifications_activity**.

## Database
Migration `0012_notifications_activity`: tables, `notify(user_ids uuid[], type, title, body, link)` and `log_activity(...)` functions, triggers for each event listed in schema.md (use `my_brand_member_ids(brand_id)` / admin list helpers). Keep triggers small; one function per event.

## Frontend
- Topbar bell: unread count (`refetchInterval: 60_000`, focus refetch), dropdown (desktop) / page (mobile) with list, click → mark read + navigate to `link`, "Mark all read".
- Admin Home "Today" list = unread notifications + overdue items (deliverables past due, invoices overdue, follow-ups due).
- Project → Activity tab: timeline from activity_log (admin all; brand allowed subset).
- Badges in nav (approvals, invites, inbox) from one RPC `my_badges()` returning counts → single query `['badges']`.

## Done when
- [ ] Each event in schema.md creates the right notification for the right people only.
- [ ] Build + lint, reset, types, PROGRESS.md, commit.

## Later (not now)
Web push (needs the PWA installed on iOS) and email copies via Resend.
