import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/** Reads .env.e2e (gitignored) into process.env. Values are never printed. */
function loadE2eEnv() {
  if (!existsSync(".env.e2e")) return;
  for (const line of readFileSync(".env.e2e", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadE2eEnv();

// One id per run, shared with the workers through the environment. Every row the tests create
// carries it ("E2E-<run>-m …" / "e2e-<run>m-…@mira.dev").
process.env.E2E_RUN ??= Date.now().toString(36).slice(-6);

// 5173 is the only local origin the edge functions accept (admin-create-user, forms).
const PORT = 5173;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30 * 60 * 1000,
  // DEV is a hosted Supabase project: some calls take several seconds
  expect: { timeout: 25_000 },
  globalSetup: "./e2e/support/warmup.ts",
  reporter: [["list"], ["./e2e/support/report-writer.ts"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    actionTimeout: 25_000,
    navigationTimeout: 30_000,
    trace: "off",
    screenshot: "off",
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    // E2E_REUSE=1 uses a dev server already running on 5173 (its own Turnstile key, so the
    // website-form steps then do not use the test key).
    reuseExistingServer: process.env.E2E_REUSE === "1",
    timeout: 120_000,
    // Cloudflare's always-pass TEST site key, only for this dev server process. Vite gives
    // process env priority over .env files, so production config is untouched.
    env: { VITE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA" },
  },
});
