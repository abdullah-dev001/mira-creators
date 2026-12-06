# P15 — PWA (install on phone and laptop)

**Goal:** installable app with icons, fast reloads, update prompt and install guidance (especially iPhone).

**Read:** this file only. Icons are in `brand/logo/pwa-icons/` and `brand/logo/favicon/`.

## Build
1. `vite-plugin-pwa` with `registerType: 'prompt'`.
   Manifest: `name: "Mira Creators"`, `short_name: "Mira"`, `start_url: "/app"`, `scope: "/"`, `display: "standalone"`, `background_color: "#161015"`, `theme_color: "#161015"`, icons `pwa-192x192.png`, `pwa-512x512.png`, `maskable-512x512.png` (purpose maskable). Copy icons to `public/icons/`.
2. `index.html`: favicon.svg + favicon.ico, `apple-touch-icon.png`, `<meta name="apple-mobile-web-app-capable" content="yes">`, status bar style `black-translucent`, `theme-color` meta for both color schemes, `viewport-fit=cover`.
3. Workbox caching:
   - precache the built app shell (JS/CSS/HTML/fonts/icons)
   - **do not** cache Supabase REST/Auth/Storage responses in the service worker (`NetworkOnly` for `*.supabase.co`) — private data must not sit in a shared cache; TanStack Query handles data caching
   - navigation fallback to `index.html`, plus a branded `offline.html` when there is no network and no cache.
4. Update flow: `useRegisterSW` → toast "New version available" with **Refresh**.
5. Install UX (`features/pwa/`):
   - Android/desktop Chrome/Edge: catch `beforeinstallprompt`, show "Install app" in the avatar menu and on creator/brand home.
   - iPhone/iPad Safari (no install prompt exists): if iOS and not `navigator.standalone`, show the guide card: "Tap Share → Add to Home Screen". Dismiss saved for 14 days.
   - Push notifications are **not** in v1 (on iOS they only work after Add to Home Screen; plan them later).
6. Optional, recommended for brand/creator: persist the TanStack Query cache to IndexedDB (`@tanstack/react-query-persist-client` + an async IndexedDB persister) so the last data shows instantly; `maxAge` 24h, `buster` = app version, **clear on logout**.

## Done when
- [ ] Chrome Lighthouse "Installable" passes; app installs on Android and desktop; iPhone shows the guide and works from the home screen.
- [ ] After a new deploy, the refresh toast appears and loads the new version.
- [ ] Logged-out device has no private data left in caches/IndexedDB.
- [ ] Build + lint, PROGRESS.md, commit.
