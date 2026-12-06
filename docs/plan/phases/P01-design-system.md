# P01 — Design system

**Goal:** every base component from the UI guidelines, themed with tokens, shown on a `/dev/ui` page. All later phases only compose these.

**Read:** `design/ui-guidelines.md`, `design/tokens/tokens.css`. Screenshots: `design/screens/desktop/admin-home-dark.png`, `admin-home-light.png`, `logo-kit.png`.

## Build
1. `src/styles/index.css`: `@import "tailwindcss";`, `@import "./tokens.css";`, font imports (`@fontsource-variable/fraunces/opsz.css`, `@fontsource-variable/dm-sans/opsz.css` — check the package for the exact file names).
2. Theme: `stores/ui.ts` (zustand + `persist`) with `theme: 'dark' | 'light'`, default dark; effect sets `document.documentElement.dataset.theme`. Set `data-theme="dark"` in `index.html` too so there is no flash.
3. `lib/cn.ts` (clsx + tailwind-merge).
4. `components/brand/Logo.tsx`: variants `stacked | horizontal | wordmark | icon`, tones `aubergine | cream | blush | charcoal`. Copy the SVGs from `brand/logo/svg/` into `src/assets/logo/` and import them as React components or `<img>`.
5. `components/ui/`: Button, IconButton, Input, Textarea, Select, Checkbox, Switch, Label, FieldError, Card, StatCard, Badge, StatusBadge (maps every status from schema.md to a colour), StageBar, Progress, Tabs, Table (desktop) + `ResponsiveList` (cards on mobile), Avatar, EmptyState, Skeleton, Modal + Sheet (one `Dialog` that becomes a bottom sheet under 640px), Toast (simple provider), Dropdown menu, Tooltip, Spinner, ThemeToggle, MoneyText (`PKR 1,20,000`), DateText.
   Use native elements and small hooks; add Radix primitives only if a component needs real a11y behaviour (dialog, dropdown). Keep the dependency list short.
6. `lib/format.ts`: `formatPKR(n)` with `Intl.NumberFormat('en-PK')`, `formatDate`, `formatRelative`.
7. `/dev/ui` route (dev only) showing every component in both themes.

## Done when
- [ ] `/dev/ui` shows all components; theme toggle switches everything with no hard-coded colours.
- [ ] Fonts load offline (self-hosted).
- [ ] Build + lint pass, PROGRESS.md updated, commit `feat: design system`.

## Don't
Connect to Supabase or build real pages.
