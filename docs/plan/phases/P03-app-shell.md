# P03 — App shell (Slack-like layout)

**Goal:** the logged-in layout for all three roles, responsive, with navigation to placeholder pages.

**Read:** `design/ui-guidelines.md` §3. Screenshots: `desktop/admin-home-dark.png`, `desktop/brand-approvals.png`, `desktop/creator-home.png`, `mobile/creator-home-mobile.png`, `mobile/brand-approvals-mobile.png`.

## Build
1. `components/layout/AppShell.tsx` with `Rail`, `Sidebar`, `Topbar`, `MobileTabBar`, `Drawer`.
   - ≥1024px: rail + sidebar + main. 640–1023: sidebar in a drawer, menu button in top bar. <640: top bar + bottom tabs, sidebar items reachable from "More".
   - Safe areas: `padding-bottom: env(safe-area-inset-bottom)` on the tab bar; `viewport-fit=cover` in index.html.
2. `app/nav.ts` — one config per role (label, icon, path, badge key, show in mobile tabs?):
   - **admin:** Home, Inbox (messages), Projects, Brands & leads, Creators, Social media (SMM projects), UGC orders, Tech projects, Reports, Money (invoices + payouts), Settings
   - **brand:** Home, Approvals, Campaigns & projects, Reports, Content library, Invoices, Services, Messages
   - **creator:** Home, Tasks, Invites, Payments, Media kit, Profile, Messages
3. Sidebar "channels": list of active projects as `# slug` (query added in P06 — leave a hook that returns [] for now). Role badge (ADMIN/BRAND/CREATOR). Brand sidebar shows the brand name + "managed by Mira." Creator sidebar shows "CREATOR".
4. Topbar: page title slot, search (admin only, can be a stub), theme toggle, notifications bell (stub), avatar menu (Profile, Log out).
5. Routes: `/app/admin/*`, `/app/brand/*`, `/app/creator/*`, each `lazy()` loaded; placeholder `EmptyState` page for every nav item.
6. Route-level `ErrorBoundary` and a 404 page.

## Done when
- [ ] All nav items open a page for each role, at 390px, 800px and 1440px.
- [ ] Theme toggle works in the shell. Active nav item highlighted.
- [ ] Each role bundle is a separate chunk (check `vite build` output).
- [ ] Build + lint, PROGRESS.md, commit.
