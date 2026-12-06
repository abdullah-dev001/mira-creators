# P10 — Messages (no realtime)

**Goal:** Slack-like inbox for admin↔brand and admin↔creator. Brand↔creator is impossible by design.

**Read:** `schema.md` **0009_messages**.

## Database
Migration `0009_messages`: threads (with the check constraint), messages, message_originals, thread_reads, `mask_contact_info` trigger, `my_unread_counts()` RPC, bucket `message-files`. Trigger on message insert updates `threads.last_message_at`.
Write SQL tests for the masking regex now (see P16 folder `supabase/tests/`): `0300 123 4567`, `+92 300 1234567`, `name@gmail.com`, `@noor.lawn`, `instagram.com/x`, `wa.me/92…` → all masked; normal text and prices like `PKR 18,000` stay.

## Frontend
- **Admin Inbox**: thread list (brands and creators, filter, unread dots) + conversation pane; on mobile list → conversation screens. New thread from brand/creator/project pages. Admin sees a small "masked" tag and can view the original.
- **Brand / Creator Messages**: one thread with "Mira team" by default (+ per-project threads if admin creates them).
- Composer: text + attachments (images/PDF to `message-files`), Enter to send, Shift+Enter new line.
- **Refreshing without realtime:**
  - open conversation: `refetchInterval: 15_000` only while the tab is visible (`refetchIntervalInBackground: false`)
  - thread list + unread badge: `refetchInterval: 60_000` + `refetchOnWindowFocus`
  - after send: optimistic append, then invalidate.
- Mark read: upsert `thread_reads` when a conversation is opened.
- If a message was masked, show the sender a one-time notice: "Contact details are hidden. Mira handles all coordination."

## Done when
- [ ] Brand and creator can each talk to admin; neither can create or read a thread with the other (console test).
- [ ] Phone/email/handle in a brand or creator message is masked; admin sees original.
- [ ] Build + lint, reset, types, tests, PROGRESS.md, commit.
