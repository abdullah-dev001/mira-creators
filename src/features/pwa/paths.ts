/**
 * The app area: only these paths register the service worker and get the cached app shell.
 * Keep in sync with APP_NAV in vite.config.ts (the service worker cannot import this file).
 * Website pages (/, /services/*, /brief, /creators/apply) and public kits (/kit/*) never do.
 */
export const APP_PATH =
  /^\/(app|login|signup|pending|change-password|forgot-password|reset-password)(\/|$)/;

export const isAppPath = (pathname: string) => APP_PATH.test(pathname);
