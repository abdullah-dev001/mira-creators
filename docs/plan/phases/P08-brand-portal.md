# P08 — Brand portal (complete)

**Goal:** a brand user can do everything they need without messaging you.

**Read:** screenshots `desktop/brand-approvals.png`, `mobile/brand-approvals-mobile.png`. No new migrations (add small RPCs only if needed).

## Pages
1. **Home**: greeting, "needs your action" (shortlists + drafts waiting), active projects with stage bars, latest report card, unpaid invoice card, services panel (active + locked from P05).
2. **Approvals**: tabs Creators (P07) and Drafts (deliverables `sent_to_brand`) with preview, Approve / Request changes (feedback text required for changes).
3. **Campaigns & projects**: list + detail (from P06), with creators shown by code and their status.
4. **Content library**: grid of approved/published content, filters by project/platform/type, download finals, published post links.
5. **Reports** and **Invoices**: list pages wired in P11/P12 (show EmptyState until then).
6. **Services**: from P05.
7. **Team** (brand owner only): list of brand members (read-only in v1; adding members goes through admin).
8. **Profile**: name, phone, password change, theme.

## Done when
- [ ] Every brand nav item works on mobile and desktop with loading/empty/error states.
- [ ] Brand owner and member see the same data (member cannot see Team edit actions).
- [ ] Build + lint, PROGRESS.md, commit.
