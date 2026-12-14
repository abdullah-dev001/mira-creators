import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import {
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { loadState, record, RESULTS_DIR, saveState, STATE_DIR, type State } from "./results";

export const RUN = process.env.E2E_RUN as string;
/** Password every E2E account is moved to on its first login. */
export const NEW_PASSWORD = `E2e-${RUN}-Pass!9`;
const STOP_ON_FAIL = process.env.E2E_STOP_ON_FAIL === "1";
/** Dev only: with a fixed E2E_RUN, steps that already passed in that run are not repeated. */
const RESUME = process.env.E2E_RESUME === "1";
/** Re-run part of the edge flow, e.g. E2E_ONLY=D2: other D steps are not run or recorded. */
const ONLY = process.env.E2E_ONLY;

/** "E2E-<run>-d" / "E2E-<run>-m": the prefix of every name the tests create. */
export function tagFor(info: TestInfo) {
  return `E2E-${RUN}-${info.project.name[0]}`;
}
/** Login emails: e2e-<run><d|m>-<who>@mira.dev */
export function emailFor(info: TestInfo, who: string) {
  return `e2e-${RUN}${info.project.name[0]}-${who}@mira.dev`.toLowerCase();
}

export class Skip extends Error {}

const shared: Record<string, State> = {};

type StepOpts = {
  /** Page to screenshot after the step (default: the flow's current page). */
  page?: Page;
  /** Hint for the report when the step fails. */
  cause?: string;
  /** State keys this step needs; missing → skipped with a note. */
  needs?: string[];
};

/**
 * Runs the numbered steps of one flow. Each step: run → screenshot → record pass/fail.
 * A failed step does not stop the flow (later steps that need its data are skipped through
 * `needs`), unless E2E_STOP_ON_FAIL=1 (used while writing the tests).
 */
export class Flow {
  state: State;
  current?: Page;
  failures = 0;
  private n = 0;

  constructor(
    public flow: string,
    readonly info: TestInfo,
  ) {
    // One state object per run + viewport, shared by every Flow in this worker.
    const key = info.project.name;
    this.state = (shared[key] ??= loadState(RUN, key));
  }

  get project() {
    return this.info.project.name;
  }

  set(key: string, value: string | undefined) {
    this.state[key] = value;
    saveState(RUN, this.project, this.state);
  }

  need(key: string): string {
    const v = this.state[key];
    if (!v) throw new Skip(`needs "${key}" from an earlier step`);
    return v;
  }

  skip(step: string, reason: string) {
    this.n++;
    record({ run: RUN, project: this.project, flow: this.flow, step, status: "skipped", error: reason });
  }

  async step(step: string, fn: () => Promise<void>, opts: StepOpts = {}) {
    this.n++;
    if (ONLY && this.flow === "D" && !step.startsWith(ONLY)) return;
    const base = { run: RUN, project: this.project, flow: this.flow, step };
    const missing = (opts.needs ?? []).filter((k) => !this.state[k]);
    if (missing.length) {
      record({ ...base, status: "skipped", error: `needs ${missing.join(", ")} from an earlier step` });
      return;
    }
    const doneKey = `done:${this.flow}:${step}`;
    if (RESUME && this.state[doneKey]) {
      record({ ...base, status: "passed", error: "resumed" });
      return;
    }
    const slug = `${this.flow}-${String(this.n).padStart(2, "0")}-${step}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 80);
    const shot = `e2e/screenshots/${this.project}/${slug}.png`;
    let error: unknown;
    const started = Date.now();
    try {
      await fn();
    } catch (e) {
      error = e;
    }
    const page = opts.page ?? this.current;
    let screenshot: string | undefined;
    if (page && !page.isClosed()) {
      await page.waitForTimeout(250);
      screenshot = await page
        .screenshot({ path: shot, fullPage: false, timeout: 10_000 })
        .then(() => shot)
        .catch(() => undefined);
    }
    if (error instanceof Skip) {
      record({ ...base, status: "skipped", error: error.message, screenshot });
      return;
    }
    if (error) {
      this.failures++;
      const api = apiErrors.filter((e) => e.at >= started).map((e) => e.text);
      const message =
        (error instanceof Error ? error.message : String(error)) +
        (api.length ? `\nAPI errors during the step: ${api.slice(-3).join(" ;; ")}` : "");
      if (page && !page.isClosed()) {
        mkdirSync(`${RESULTS_DIR}/debug`, { recursive: true });
        const snap = await page.locator("body").ariaSnapshot({ timeout: 5000 }).catch(() => "");
        writeFileSync(`${RESULTS_DIR}/debug/${this.project}-${slug}.yml`, `# ${page.url()}\n# ${message}\n${snap}`);
      }
      record({ ...base, status: "failed", error: message, screenshot, cause: opts.cause });
      if (STOP_ON_FAIL) throw error;
      return;
    }
    record({ ...base, status: "passed", screenshot });
    this.set(doneKey, "1");
  }

  /** Call at the end so the Playwright test itself shows failed when a step failed. */
  done() {
    expect(this.failures, `${this.failures} step(s) failed — see e2e/REPORT.md`).toBe(0);
  }
}

// ---------- actors ----------

export type Actor = { ctx: BrowserContext; page: Page };

/** Supabase calls that returned 4xx/5xx, newest last (all pages), for failure notes. */
export const apiErrors: { at: number; text: string }[] = [];

function watchApi(page: Page) {
  page.on("response", async (r) => {
    if (r.status() < 400 || !/supabase\.co\//.test(r.url())) return;
    const path = new URL(r.url()).pathname.replace(/^\/(rest|functions|storage|auth)\/v1/, "$1");
    let body = "";
    try {
      body = (await r.text()).slice(0, 300);
    } catch {
      /* gone */
    }
    apiErrors.push({ at: Date.now(), text: `${r.request().method()} ${path} → ${r.status()} ${body}` });
  });
}

export async function newActor(browser: Browser, info: TestInfo, storageState?: string): Promise<Actor> {
  const u = info.project.use;
  const ctx = await browser.newContext({
    baseURL: u.baseURL,
    viewport: u.viewport,
    isMobile: u.isMobile,
    hasTouch: u.hasTouch,
    deviceScaleFactor: u.deviceScaleFactor,
    userAgent: u.userAgent,
    serviceWorkers: "block",
    permissions: ["clipboard-read", "clipboard-write"],
    acceptDownloads: true,
    storageState,
  });
  ctx.setDefaultTimeout(25_000);
  // The dev server shows the TanStack Query devtools button over the bottom-right corner, where
  // the message composer's Send button sits. It is not in production builds: hide it.
  await ctx.addInitScript(() => {
    const css = ".tsqd-parent-container{display:none!important}";
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = css;
      document.head.appendChild(st);
    });
  });
  const page = await ctx.newPage();
  watchApi(page);
  return { ctx, page };
}

export async function login(page: Page, email: string, password: string) {
  // Supabase Auth rate-limits sign-ins per IP; a long suite can hit it, so wait and retry.
  for (let attempt = 1; ; attempt++) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const auth = page.waitForResponse((r) => r.url().includes("/auth/v1/token"), { timeout: 30_000 }).catch(() => null);
    await page.getByRole("button", { name: "Log in" }).click();
    const res = await auth;
    if (res && res.status() === 429 && attempt < 4) {
      await page.waitForTimeout(60_000 * attempt);
      continue;
    }
    try {
      await expect(page).not.toHaveURL(/\/login/, { timeout: 30_000 });
      return;
    } catch (e) {
      const alerts = (await page.getByRole("alert").allInnerTexts().catch(() => [])).join(" / ");
      throw new Error(`Login did not leave /login (auth HTTP ${res?.status() ?? "none"}; page says: ${alerts || "nothing"})`, { cause: e });
    }
  }
}

export async function adminLogin(page: Page) {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD missing in .env.e2e");
  await login(page, email, password);
  await expect(page).toHaveURL(/\/app\/admin/);
}

/** First login with a temp password → forced change → app home. */
export async function firstLogin(page: Page, email: string, temp: string, next: string) {
  await login(page, email, temp);
  await expect(page).toHaveURL(/\/change-password/);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Repeat new password").fill(next);
  await page.getByRole("button", { name: /save|change|continue/i }).first().click();
  await expect(page).toHaveURL(/\/app\//, { timeout: 30_000 });
}

/**
 * Browser sessions per person, logged in on first use: "admin" from .env.e2e, others with the
 * e2e email for that key and the password stored in state (`pw_<key>`).
 */
export class Sessions {
  private pages = new Map<string, Actor>();
  constructor(
    private browser: Browser,
    private info: TestInfo,
    private flow: Flow,
  ) {}

  /** A fresh logged-out page (closed with the rest). */
  async anon(name = "anon"): Promise<Page> {
    const a = await newActor(this.browser, this.info);
    this.pages.set(`${name}-${this.pages.size}`, a);
    return a.page;
  }

  /** A page with no login yet for `key` (for first-login steps). */
  async raw(key: string): Promise<Page> {
    const existing = this.pages.get(key);
    if (existing) return existing.page;
    const a = await newActor(this.browser, this.info);
    this.pages.set(key, a);
    return a.page;
  }

  /** Saved login of `key` for this run + viewport, reused by later specs (fewer sign-ins). */
  private authFile(key: string) {
    return `${STATE_DIR}/auth-${RUN}-${this.info.project.name}-${key}.json`;
  }

  async as(key: string): Promise<Page> {
    const existing = this.pages.get(key);
    if (existing && !(existing.page.url() === "about:blank")) {
      this.flow.current = existing.page;
      return existing.page;
    }
    if (!existing && existsSync(this.authFile(key))) {
      const a = await newActor(this.browser, this.info, this.authFile(key));
      await a.page.goto("/app");
      const ok = await a.page.waitForURL(/\/app\/(admin|brand|creator)/, { timeout: 20_000 }).then(() => true, () => false);
      if (ok) {
        this.pages.set(key, a);
        this.logged.add(key);
        this.flow.current = a.page;
        return a.page;
      }
      await a.ctx.close();
    }
    const page = await this.raw(key);
    if (key === "admin") await adminLogin(page);
    else {
      const pw = this.flow.need(`pw_${key}`);
      await login(page, emailFor(this.info, key), pw);
    }
    this.logged.add(key);
    await this.pages.get(key)!.ctx.storageState({ path: this.authFile(key) });
    this.flow.current = page;
    return page;
  }

  private logged = new Set<string>();

  async close() {
    for (const [key, a] of this.pages) {
      // save the newest tokens (Supabase rotates refresh tokens) before closing
      if (this.logged.has(key)) await a.ctx.storageState({ path: this.authFile(key) }).catch(() => undefined);
      await a.ctx.close().catch(() => undefined);
    }
  }
}

// ---------- small helpers ----------

export const dialog = (page: Page, name?: string | RegExp) =>
  name ? page.getByRole("dialog", { name }) : page.getByRole("dialog").last();

export const button = (scope: Page | Locator, name: string | RegExp, exact = false) =>
  scope.getByRole("button", { name, exact });

export async function toast(page: Page, text: string | RegExp) {
  // visible only: a hidden <option> with the same text (e.g. "Published") must not match
  await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
}

/** Reads the temp password dialog (shows the password), copies, and closes it. */
export async function takeTempPassword(page: Page): Promise<{ email: string; password: string }> {
  const d = page.getByRole("dialog").filter({ hasText: "Send these on WhatsApp now" });
  await expect(d).toBeVisible({ timeout: 30_000 });
  await d.getByRole("button", { name: "Show password" }).click();
  const password = (await d.locator("span.font-mono").innerText()).trim();
  const email = (await d.locator("dd").first().innerText()).trim();
  await d.getByRole("button", { name: /Copy login details/ }).click();
  await expect(d.getByRole("button", { name: "Copied", exact: true })).toBeVisible();
  await d.getByRole("button", { name: "I've copied it" }).click();
  await expect(d).toBeHidden();
  return { email, password };
}

export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** The text a user can see on the page plus every JSON response body the page received. */
export function captureResponses(page: Page) {
  const bodies: { url: string; body: string }[] = [];
  page.on("response", async (r) => {
    const url = r.url();
    if (!/supabase\.co\/(rest|storage|functions)/.test(url)) return;
    if (!(r.headers()["content-type"] ?? "").includes("json")) return;
    try {
      bodies.push({ url, body: await r.text() });
    } catch {
      /* body gone (navigation) */
    }
  });
  return bodies;
}

/** Fails when any forbidden string shows in the page text. */
export async function expectNoLeak(page: Page, forbidden: string[], where: string) {
  const text = (await page.locator("body").innerText()).toLowerCase();
  const hits = forbidden.filter((f) => f && text.includes(f.toLowerCase()));
  expect(hits, `${where}: page shows ${hits.join(", ")}`).toEqual([]);
}

/**
 * The visible row/card containing `text`, clicking "Load more" until it shows: lists are paged and
 * E2E rows from earlier runs can push this run's row off the first page.
 */
export async function findRow(page: Page, text: string | RegExp, tries = 10): Promise<Locator> {
  const row = rowOf(page, text).first();
  for (let i = 0; i < tries; i++) {
    if (await row.isVisible().catch(() => false)) break;
    const more = page.getByRole("button", { name: /^Load more/ }).filter({ visible: true }).first();
    if (await more.isVisible().catch(() => false)) await more.click();
    await page.waitForTimeout(1_000);
  }
  await expect(row).toBeVisible();
  return row;
}

/** A table row (desktop) or its list-card (390px) containing `text`; only the visible one. */
export const rowOf = (scope: Page | Locator, text: string | RegExp) =>
  scope.locator("tr, li").filter({ hasText: text }).filter({ visible: true });
