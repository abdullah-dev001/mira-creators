import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { injectThemeScript } from "./scripts/inject-theme.js";

/** Dev server only; production gets the same script in app.html from scripts/prerender.mjs. */
const themeInit: Plugin = {
  name: "mira-theme-init",
  apply: "serve",
  transformIndexHtml: (html) => injectThemeScript(html),
};

/** app.html / offline.html / theme-init.js are written after this build (prerender), so they get a build revision. */
const BUILD_ID = Date.now().toString(36);

/** App-area navigations: same list as src/features/pwa/paths.ts. */
const APP_NAV =
  /^\/(app|login|signup|pending|change-password|forgot-password|reset-password)(\/|$)/;

/**
 * Service worker (registered only from the app area, see PwaUpdater):
 * - precaches the app shell + static assets only (no website HTML);
 * - app-area navigations → cached app.html (new deploys arrive through the Refresh prompt);
 * - every other navigation (the website) → network only, never a stale page; offline.html
 *   when there is no network;
 * - Supabase API / auth / storage / signed URLs → network only, never cached.
 */
const pwa = (ssr: boolean) =>
  VitePWA({
    // SSR (prerender) build: kept so the virtual module resolves, but writes no service worker.
    disable: ssr,
    registerType: "prompt",
    injectRegister: false,
    // Own file in public/, linked only from app.html: the website is not an installable app.
    manifest: false,
    workbox: {
      globPatterns: ["**/*.{js,css,woff,woff2,svg,png,ico,webmanifest}"],
      globIgnores: ["**/og-image-*", "**/favicon-*.png"],
      // Big, rarely used chunks (PDF rendering) load from the network instead.
      maximumFileSizeToCacheInBytes: 1_500_000,
      additionalManifestEntries: [
        { url: "/app.html", revision: BUILD_ID },
        { url: "/offline.html", revision: BUILD_ID },
        { url: "/theme-init.js", revision: BUILD_ID },
      ],
      navigateFallback: "/app.html",
      navigateFallbackAllowlist: [APP_NAV],
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        {
          urlPattern: ({ url }) =>
            /\.supabase\.(co|in)$/.test(url.hostname) ||
            url.pathname.startsWith("/storage/") ||
            url.pathname.startsWith("/auth/") ||
            url.pathname.startsWith("/rest/") ||
            url.pathname.startsWith("/functions/") ||
            url.searchParams.has("token"),
          handler: "NetworkOnly",
        },
        {
          urlPattern: ({ request }) => request.mode === "navigate",
          handler: "NetworkOnly",
          options: { precacheFallback: { fallbackURL: "/offline.html" } },
        },
      ],
    },
  });

/**
 * Client build only: which modules ended up in which chunk, for scripts/bundle-report.mjs.
 * Written outside dist/ so source paths are never deployed.
 */
const chunkMap: Plugin = {
  name: "mira-chunk-map",
  apply: (_config, env) => env.command === "build" && !env.isSsrBuild,
  writeBundle(_options, bundle) {
    const chunks = Object.values(bundle)
      .filter((c) => c.type === "chunk")
      .map((c) => ({
        file: c.fileName,
        imports: c.imports,
        dynamicImports: c.dynamicImports,
        modules: Object.keys(c.modules).map((id) => id.replace(process.cwd() + "/", "")),
      }));
    mkdirSync("node_modules/.cache", { recursive: true });
    writeFileSync("node_modules/.cache/mira-chunks.json", JSON.stringify(chunks));
  },
};

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), themeInit, pwa(Boolean(isSsrBuild)), chunkMap],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
}));
