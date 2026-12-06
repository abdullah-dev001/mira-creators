# Mira Creators — UI guidelines

Read this together with `tokens/tokens.css` and the screenshot of the screen you are building (`screens/`). Only open the screenshot you need.

## 1. Two looks, one brand

| Surface | Look | Background | Where |
|---|---|---|---|
| Website (public) | Cream, editorial | `bg-cream`, text `text-charcoal`, headings `text-aubergine` | `/`, `/services/*`, `/creators/apply`, `/brief` |
| App (logged in) | Slack-like, **dark by default**, light optional | semantic tokens: `bg-bg`, `bg-surface`, `text-text`, `text-muted` | `/app/*` |

Never hard-code hex values in components. Use the token classes. Brand colours (`aubergine`, `cream`, `blush`, `charcoal`, `plum`) are for the website and the logo; semantic colours (`bg`, `surface`, `inset`, `border`, `text`, `muted`, `accent`, `primary` …) are for the app so the theme switch works.

## 2. Type

- Headings: **Fraunces** 600, `tracking-heading` (−0.035em). Hero/display: `tracking-display` (−0.04em). Logo: Fraunces 700.
- Everything else: **DM Sans** 400/500/600/700, `tracking-body` (−0.01em) on `<html>`.
- Self-host with `@fontsource-variable/fraunces` and `@fontsource-variable/dm-sans` (works offline in the PWA). Files are also in `brand/fonts/`.

| Token | Size / line height | Use |
|---|---|---|
| display | 72 / 1.02 (mobile 44) | Website hero |
| h1 | 48 / 1.08 (mobile 34) | Website section titles |
| h2 | 34 / 1.1 | App page titles on desktop, website sub-sections |
| h3 | 26 / 1.15 | Card titles (serif) |
| title | 22 / 1.2 | App card headings |
| body | 16 / 1.55 | Paragraphs |
| ui | 15 / 1.4 | Sidebar items, buttons, table cells |
| small | 13 | Meta lines, helper text |
| caption | 12 | Labels; uppercase labels use 12/700 + `tracking-label` |

## 3. Layout

### Website
- Max content width 1200px, side padding 32px (mobile 20px). Section padding 88–96px (mobile 56px).
- Grids use `auto-fit, minmax()` so they collapse naturally; on mobile force 2 columns for step lists and creator cards.
- Header: logo left, links centre (hidden < 860px), `Log in` + primary button right. Below 640px the primary button moves into the hamburger menu.

### App (desktop ≥ 1024px)
```
| rail 68px | sidebar 248–280px | main (flex) |
```
- Rail (`bg-rail`): logo tile "M." on top, workspace icons, avatar at bottom.
- Sidebar (`bg-sidebar`, `text-sidebar-fg`): logo + role badge (ADMIN / BRAND / CREATOR), search, nav items, "channels" (active projects as `# project-slug`), messages list.
- Main: top bar 56px (`bg-topbar`, bottom border), then page content with 28px padding.

### App (tablet 640–1023px)
- Rail hidden, sidebar becomes a slide-in drawer opened from a menu button in the top bar.

### App (mobile < 640px)
- Top bar: logo tile or brand name, notification bell, avatar.
- Bottom tab bar (5 tabs max, sticky, 18px bottom padding for the iPhone home indicator; use `env(safe-area-inset-bottom)`).
  - Admin: Home, Projects, Creators, Money, More
  - Brand: Home, Approvals, Reports, Invoices, Messages
  - Creator: Home, Tasks, Invites, Payments, Messages
- Cards full width, 16–18px page padding, actions as full-width button pairs.

## 4. Components (build these in Phase 01)

| Component | Notes |
|---|---|
| Button | variants `primary` (bg-primary text-primary-fg), `secondary` (border), `ghost`, `danger`; sizes sm 36 / md 44 / lg 52; radius `md`; loading state with spinner; full-width option |
| Input, Textarea, Select | 44px height, `bg-inset`, border `border-border`, focus ring `accent`; label above, helper/error below (error in `danger`) |
| Card | `bg-surface`, border, radius `xl` (16), padding 16–20 |
| StatCard | label (small, muted), value (serif 26–30), delta/sub line |
| Badge / Chip | radius full, `bg-chip text-chip-fg`; status colours: success, warning, danger, muted |
| StageBar | horizontal stage chips for a project (done = fill, current = outlined accent, next = muted) |
| Progress | 6px track `bg-track`, fill `bg-fill` |
| Table | header 13px muted on `bg-inset`; rows 52px; on mobile render as stacked cards |
| Tabs | underline tabs on desktop, scrollable pill tabs on mobile |
| Avatar | initials on `bg-sidebar-active`, sizes 28/36/56 |
| CreatorCard (brand view) | watermarked sample, code (LH-07), follower range, engagement, % women, fee, Approve / Pass. **Never** a name, handle, link or contact |
| LockedServiceCard | lock icon, service name, teaser line with the brand's own number, `Demo` / `Get a quote` button → creates a lead |
| EmptyState | icon, one line, one action |
| Skeleton | for every list while loading |
| Modal / Sheet | modal on desktop, bottom sheet on mobile |
| Toast | bottom-right desktop, top on mobile |
| ThemeToggle | dark / light, saved in localStorage |
| Logo | `<Logo variant="stacked|horizontal|wordmark|icon" tone="aubergine|cream|blush" />` using the SVGs in `brand/logo/svg` |

## 5. States and copy

- Every list has loading (skeleton), empty and error states.
- Money always as `PKR 1,20,000` (South Asian grouping, `Intl.NumberFormat('en-PK')`). Dates like `14 Dec` or `14 Dec 2026`.
- Buttons say what they do: "Approve", "Upload draft", "Send brief" — not "Submit" or "OK".
- Status names are the same everywhere (see `docs/plan/schema.md` enums).

## 6. Accessibility

- Text contrast ≥ 4.5:1 in both themes (the tokens are chosen for this; check new colours).
- Touch targets ≥ 44px. Visible focus ring on every interactive element.
- Icons that act as buttons need `aria-label`.

## 7. Screens in this kit

| File | What it shows |
|---|---|
| desktop/website-landing.png | Landing page |
| desktop/website-service-influencer.png | Service detail template (same layout for all 7 services) |
| desktop/admin-home-dark.png / admin-home-light.png | Admin home, both themes |
| desktop/admin-campaign-detail.png | Campaign detail (stages, creators, money, activity) |
| desktop/brand-approvals.png | Brand portal shortlist + locked services |
| desktop/creator-home.png | Creator portal |
| desktop/logo-kit.png | Logo, colours, type |
| mobile/*.png | Landing, service page, creator home and brand approvals at 390px |

The `html/` folder has the same screens as plain HTML (open in a browser). Use them to copy spacing and structure, then rebuild as React components with Tailwind classes. Do not paste their inline styles into the app.
