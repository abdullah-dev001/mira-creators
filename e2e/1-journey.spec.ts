/**
 * Flows A (creator journey) and B (brand journey) from docs/guide/flows.md, run as the one
 * story they are on DEV: one E2E brand, one influencer project, three Lahore creators
 * (A accepts, B declines, C is passed) and one Karachi creator K (used by flow E).
 */
import { expect, test, type Page } from "@playwright/test";
import {
  addDays,
  button,
  dialog,
  emailFor,
  expectNoLeak,
  firstLogin,
  Flow,
  login,
  RUN,
  Sessions,
  Skip,
  tagFor,
  takeTempPassword,
  toast,
  today,
  NEW_PASSWORD,
} from "./support/flow";
import { makeImage } from "./support/files";

const VERIFY_ERROR =
  /We could not verify you are human|Something went wrong\. Please try again|Please complete the check above/;
const OPTION_A =
  "blocked by design (option a): the DEV function checks tokens with the real Turnstile secret (and allows only the :5173 origin), so the test run is refused. Form fields and the check widget (test key → Success!) worked.";

test("A + B: creator and brand journeys (setup part)", async ({ browser }, info) => {
  const tag = tagFor(info);
  const f = new Flow("A", info);
  const S = new Sessions(browser, info, f);
  f.set("tag", tag);

  // ---------------- A1 ----------------
  const anon = await S.anon();
  f.current = anon;
  await f.step("A1 apply form shows all fields", async () => {
    await anon.goto("/creators/apply");
    for (const l of ["Full name", "City", "Instagram", "Followers (your biggest account)", "WhatsApp number", "Email (optional)"]) {
      await expect(anon.getByLabel(l, { exact: true }).filter({ visible: true }).first()).toBeVisible();
    }
    await expect(anon.getByText("What do you post about?")).toBeVisible();
  });
  await f.step("A1 send application (Turnstile test key)", async () => {
    await anon.goto("/creators/apply");
    await anon.getByLabel("Full name", { exact: true }).fill(`${tag} Applicant`);
    const city = anon.getByLabel("City", { exact: true }).first();
    if ((await city.evaluate((e) => e.tagName)) === "SELECT") await city.selectOption({ label: "Lahore" });
    else await city.fill("Lahore");
    await anon.getByLabel("Instagram", { exact: true }).fill(`@e2e_${RUN}`);
    await anon.getByLabel("Followers (your biggest account)").selectOption({ index: 2 });
    await anon.getByText("Lawn & pret").filter({ visible: true }).first().click();
    await anon.getByLabel("WhatsApp number").fill("0300 1234567");
    await anon.getByLabel("Email (optional)").fill(emailFor(info, "applicant"));
    await anon.waitForTimeout(3000); // the test key passes the widget by itself
    await button(anon, "Send application").click();
    const ok = anon.getByText("Thanks, we have your application.");
    const blocked = anon.getByText(VERIFY_ERROR);
    await expect(ok.or(blocked).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
    if (await blocked.first().isVisible()) throw new Skip(OPTION_A);
  });
  f.skip("A1 admin bell: new creator application", "no application row (submit blocked, option a)");
  f.skip("A2 accept application as creator", "no application row (submit blocked, option a); creators are made with Add creator instead");

  // ---------------- A2 (via Add creator) ----------------
  async function openCreator(admin: Page, key: string) {
    const code = f.need(`code_${key}`);
    await admin.goto("/app/admin/creators?tab=creators");
    await admin.getByLabel("Search creators").fill(code);
    await admin.getByRole("button", { name: new RegExp(`^${code}`) }).filter({ visible: true }).first().click();
    const drawer = dialog(admin, `Creator ${code}`);
    // the drawer sometimes stays on "Loading creator" on a slow DEV call: wait, then reopen it
    if (!(await drawer.waitFor({ timeout: 30_000 }).then(() => true, () => false))) {
      await admin.keyboard.press("Escape");
      await admin.goto("/app/admin/creators?tab=creators");
      await admin.getByLabel("Search creators").fill(code);
      await admin.getByRole("button", { name: new RegExp(`^${code}`) }).filter({ visible: true }).first().click();
      await expect(drawer).toBeVisible({ timeout: 30_000 });
    }
    return drawer;
  }

  async function addCreator(key: string, city: string, label: string) {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/creators?tab=creators");
    await button(admin, "Add creator").filter({ visible: true }).first().click();
    const d = dialog(admin, "Add creator");
    await d.getByLabel("City").selectOption(city);
    await button(d, "Add creator").click();
    const t = admin.getByText(/Creator [A-Z]{2}-\d+ added/).first();
    await expect(t).toBeVisible();
    const code = (await t.innerText()).match(/[A-Z]{2}-\d+/)![0];
    f.set(`code_${key}`, code);
    f.set(`name_${key}`, label);
    f.set(`handle_${key}`, `e2e_${RUN}_${key}`);
    const drawer = dialog(admin, `Creator ${code}`);
    // the drawer sometimes stays on "Loading creator" on a slow DEV call: wait, then reopen it
    if (!(await drawer.waitFor({ timeout: 30_000 }).then(() => true, () => false))) {
      await admin.keyboard.press("Escape");
      await admin.goto("/app/admin/creators?tab=creators");
      await admin.getByLabel("Search creators").fill(code);
      await admin.getByRole("button", { name: new RegExp(`^${code}`) }).filter({ visible: true }).first().click();
      await expect(drawer).toBeVisible({ timeout: 30_000 });
    }
    await drawer.getByLabel("Status").selectOption("active");
    for (const n of ["Lawn", "Pret", "Instagram"]) {
      await drawer.getByRole("checkbox", { name: n, exact: true }).check();
    }
    await drawer.getByLabel("Tier").selectOption({ index: 2 });
    await drawer.getByLabel("Follower range").fill("25k–40k");
    await drawer.getByLabel("Engagement rate (%)").fill("5.2");
    await drawer.getByLabel("Audience women (%)").fill("80");
    const vetted = drawer.getByRole("switch", { name: "Vetted by Mira" });
    if ((await vetted.getAttribute("aria-checked")) !== "true") await vetted.click();
    await button(drawer, "Save", true).filter({ visible: true }).first().click();
    await toast(admin, "Saved");
    await drawer.getByLabel("Legal name").fill(label);
    await drawer.getByLabel("Phone / WhatsApp").fill("03001234567");
    await drawer.getByLabel("Email", { exact: true }).fill(emailFor(info, key));
    await drawer.getByLabel("Instagram handle").fill(`e2e_${RUN}_${key}`);
    await button(drawer, "Save private details").click();
    await toast(admin, "Private details saved");
    await admin.keyboard.press("Escape");
  }

  await f.step("A2 add creator A (Lahore): Visible to brands + Private cards", () =>
    addCreator("a", "Lahore", `${tag} Creator Alpha`),
  );
  await f.step("A2 list shows vetted tick and ER", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/creators?tab=creators");
    await admin.getByLabel("Search creators").fill(f.need("code_a"));
    await expect(admin.getByRole("button", { name: new RegExp(`^${f.need("code_a")}`) }).filter({ visible: true }).first()).toBeVisible();
    await expect(admin.getByRole("img", { name: "Vetted" }).filter({ visible: true }).first()).toBeVisible();
    // desktop: table cell; 390px: card (the table cell is hidden)
    await expect(admin.getByText("5.2%").filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["code_a"] });
  await f.step("A2 private card filled after save", async () => {
    const admin = await S.as("admin");
    const d = await openCreator(admin, "a");
    await expect(d.getByLabel("Legal name")).toHaveValue(f.need("name_a"));
    await expect(d.getByLabel("Instagram handle")).toHaveValue(f.need("handle_a"));
    await admin.keyboard.press("Escape");
  }, { needs: ["code_a"] });
  await f.step("A2 rate card for A (Reel 50,000)", async () => {
    const admin = await S.as("admin");
    const d = await openCreator(admin, "a");
    await d.getByLabel("Reel", { exact: true }).fill("50000");
    await button(d, "Save rate card").click();
    await toast(admin, "Rate card saved");
    await admin.keyboard.press("Escape");
  }, { needs: ["code_a"] });
  await f.step("A2 add creators B, C (Lahore) and K (Karachi)", async () => {
    if (!f.state.code_b) await addCreator("b", "Lahore", `${tag} Creator Bravo`);
    if (!f.state.code_c) await addCreator("c", "Lahore", `${tag} Creator Charlie`);
    if (!f.state.code_k) await addCreator("k", "Karachi", `${tag} Creator Kilo`);
  });

  // ---------------- A3 ----------------
  async function createCreatorLogin(key: string, testWarning: boolean) {
    const admin = await S.as("admin");
    const drawer = await openCreator(admin, key);
    await button(drawer, "Create login").click();
    const d = dialog(admin, `Create login for ${f.need(`code_${key}`)}`);
    await expect(d.getByLabel("Full name")).toHaveValue(f.need(`name_${key}`));
    await expect(d.getByLabel("Login email")).toHaveValue(emailFor(info, key));
    await button(d, "Create login").click();
    if (testWarning) {
      const tp = admin.getByRole("dialog").filter({ hasText: "Send these on WhatsApp now" });
      await expect(tp).toBeVisible({ timeout: 30_000 });
      await admin.keyboard.press("Escape");
      await expect(tp.getByText("You have not used Copy. Once closed, this password cannot be shown again.")).toBeVisible();
      await expect(button(tp, "Close anyway")).toBeVisible();
      await button(tp, "Go back").click();
    }
    const { password } = await takeTempPassword(admin);
    f.set(`temp_${key}`, password);
    await expect(drawer.getByText("Has a login")).toBeVisible();
    await expect(button(drawer, "Reset password")).toBeVisible();
    await expect(button(drawer, "Message")).toBeVisible();
    await admin.keyboard.press("Escape");
  }
  await f.step("A3 create login for A (close-without-copy warning)", () => createCreatorLogin("a", true), { needs: ["code_a"] });
  await f.step("A3 create logins for B and K", async () => {
    if (!f.state.temp_b) await createCreatorLogin("b", false);
    if (!f.state.temp_k) await createCreatorLogin("k", false);
  }, { needs: ["code_b", "code_k"] });

  // ---------------- A4 ----------------
  await f.step("A4 temp login is forced to /change-password, also from /app/creator/tasks", async () => {
    const p = await S.raw("a");
    f.current = p;
    await login(p, emailFor(info, "a"), f.need("temp_a"));
    await expect(p).toHaveURL(/\/change-password/);
    await p.goto("/app/creator/tasks");
    await expect(p).toHaveURL(/\/change-password/);
  }, { needs: ["temp_a"] });
  await f.step("A4 change password → My work, Hi <first name>", async () => {
    const p = await S.raw("a");
    await p.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
    await p.getByLabel("Repeat new password").fill(NEW_PASSWORD);
    await p.getByRole("button", { name: /save|change|continue/i }).filter({ visible: true }).first().click();
    await expect(p).toHaveURL(/\/app\/creator$/);
    await expect(p.getByText(/Hi, E2E-/)).toBeVisible();
    f.set("pw_a", NEW_PASSWORD);
  }, { needs: ["temp_a"] });
  for (const k of ["b", "k"]) {
    await f.step(`A4 first login for creator ${k.toUpperCase()}`, async () => {
      const p = await S.raw(k);
      f.current = p;
      await firstLogin(p, emailFor(info, k), f.need(`temp_${k}`), NEW_PASSWORD);
      f.set(`pw_${k}`, NEW_PASSWORD);
    }, { needs: [`temp_${k}`] });
  }

  // ---------------- A5 ----------------
  await f.step("A5 profile: phone saved, rates shown read-only", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/profile");
    await p.getByLabel("Phone").fill(`0300${String(Date.now()).slice(-7)}`);
    await button(p, "Save", true).filter({ visible: true }).first().click();
    await toast(p, "Profile saved");
    await expect(p.getByRole("heading", { name: "Your rates" })).toBeVisible();
    await expect(p.getByText(/50,000/).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByRole("textbox", { name: "Reel" })).toHaveCount(0);
  }, { needs: ["pw_a"] });
  await f.step("A5 media kit: brands see the code and a follower range", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/media-kit");
    await expect(p.getByText("What brands see")).toBeVisible();
    await expect(p.getByText(`Creator ${f.need("code_a")}`).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText("25k–40k").filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["pw_a"] });
  await f.step("A5 private payout details (JazzCash) → Home shows ••• 4567", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/media-kit");
    await p.getByLabel("Payout method").selectOption("jazzcash");
    await p.getByLabel("Account title").fill(`${tag} Alpha`);
    await p.getByLabel("Account / wallet number").fill("03001234567");
    await button(p, "Save private details").click();
    await toast(p, "Saved");
    await p.goto("/app/creator");
    await expect(p.getByText(/JazzCash\s*•+\s*4567/)).toBeVisible();
  }, { needs: ["pw_a"] });
  await f.step("A5 share link on → /kit/<token> shows niche + stats, no code", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/media-kit");
    const sw = p.getByRole("switch", { name: "Public link on" });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    const share = p.locator("section, form").filter({ has: sw }).last();
    // Already saved (e.g. a re-run): Save stays disabled with nothing to save.
    const save = share.getByRole("button", { name: "Save", exact: true });
    if (await save.isEnabled()) {
      await save.click();
      await expect(p.getByText("Share link is on")).toBeVisible();
    }
    await p.reload();
    await expect(p.getByRole("switch", { name: "Public link on" })).toHaveAttribute("aria-checked", "true");
    const href = await p.getByRole("link", { name: "Preview" }).getAttribute("href");
    const url = href!.match(/\/kit\/[A-Za-z0-9_-]+/)![0];
    f.set("kit_url", url);
    const pub = await S.anon();
    f.current = pub;
    await pub.goto(url);
    await expect(pub.getByText(/Lawn/i).filter({ visible: true }).first()).toBeVisible();
    await expectNoLeak(pub, [f.need("code_a")], "public media kit");
  }, {
    needs: ["pw_a"],
    cause:
      "App bug: useSaveMediaKit upserts (ON CONFLICT DO UPDATE writes creator_id too), but 0009_portals grants UPDATE on media_kits without creator_id → 403 permission denied.",
  });
  await f.step("A5 new link → old link not found", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/media-kit");
    await button(p, "New link").click();
    await button(dialog(p, "Make a new link?"), /New link|Make/).last().click();
    await toast(p, "New link made. The old one no longer works.");
    const pub = await S.anon();
    f.current = pub;
    await pub.goto(f.need("kit_url"));
    await expect(pub.getByText("This media kit link is not available.", { exact: false })).toBeVisible();
  }, { needs: ["kit_url"] });

  // ================= B1–B5 =================
  f.flow = "B";
  f.current = anon;
  await f.step("B1 brief form fills and sends (Turnstile test key)", async () => {
    await anon.goto("/brief");
    await anon.getByLabel("Your name").fill(`${tag} Owner`);
    await anon.getByLabel("Brand name").fill(`${tag} Web Brand`);
    await anon.getByLabel("Email", { exact: true }).fill(emailFor(info, "web"));
    await anon.getByLabel("WhatsApp number").fill("0321 7654321");
    await anon.getByLabel("Service", { exact: true }).selectOption({ index: 1 });
    await anon.getByLabel("Budget range").selectOption({ index: 1 }).catch(() => undefined);
    await anon.waitForTimeout(3000);
    await button(anon, "Send brief").click();
    const ok = anon.getByText("Thanks, we have your brief.");
    const blocked = anon.getByText(VERIFY_ERROR);
    await expect(ok.or(blocked).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
    if (await blocked.first().isVisible()) throw new Skip(OPTION_A);
  });
  f.skip("B1 admin bell: New lead", "no website lead (submit blocked, option a); a manual lead is used instead");

  await f.step("B2 admin adds a lead (New lead, WhatsApp)", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/brands?tab=leads");
    await button(admin, "New lead").click();
    const d = dialog(admin, "New lead");
    await d.getByLabel("Source").selectOption("whatsapp");
    await d.getByLabel("Name", { exact: true }).fill(`${tag} Owner`);
    await d.getByLabel("Company").fill(`${tag} Brand`);
    await d.getByLabel("Phone / WhatsApp").fill("03217654321");
    await d.getByLabel("Email").fill(emailFor(info, "brand"));
    await d.getByLabel("City").fill("Lahore");
    await d.getByLabel("Service").selectOption({ label: "Influencer marketing" });
    await d.getByLabel("What they asked for").fill("E2E test lead. Influencer campaign for lawn.");
    await button(d, "Add lead").click();
    await toast(admin, "Lead added");
    f.set("brand_name", `${tag} Brand`);
  });
  const leadDrawer = (admin: Page) => admin.getByRole("dialog").filter({ hasText: `${tag} Brand` }).first();
  async function openLead(admin: Page) {
    await admin.goto("/app/admin/brands?tab=leads");
    await admin.getByRole("button", { name: new RegExp(`^${tag} Brand`) }).filter({ visible: true }).first().click();
    await expect(leadDrawer(admin)).toBeVisible();
    return leadDrawer(admin);
  }
  await f.step("B2 lead: Contacted + follow-up + notes → Lead saved", async () => {
    const admin = await S.as("admin");
    const d = await openLead(admin);
    await d.getByLabel("Status").selectOption("contacted");
    await d.getByLabel("Next follow-up").fill(addDays(1));
    await d.getByLabel("Notes").fill("E2E notes");
    await button(d, "Save", true).click();
    await toast(admin, "Lead saved");
  }, { needs: ["brand_name"] });
  await f.step("B2 convert to brand (+ Set brand active)", async () => {
    const admin = await S.as("admin");
    const d = await openLead(admin);
    await button(d, "Convert to brand").click();
    await toast(admin, `Brand "${tag} Brand" created`);
    await expect(d.getByText(/Linked to a brand/)).toBeVisible();
    const active = button(d, /Set brand active/);
    if (await active.isVisible()) {
      await active.click();
      await toast(admin, "Brand set to Active");
    }
    f.set("brand_created", "1");
    await admin.keyboard.press("Escape");
  }, { needs: ["brand_name"] });

  async function openBrand(admin: Page, tab?: string) {
    await admin.goto("/app/admin/brands?tab=brands");
    await admin.getByRole("searchbox").first().fill(`${tag} Brand`);
    await admin.getByRole("button", { name: new RegExp(`^${tag} Brand`) }).filter({ visible: true }).first().click();
    const d = dialog(admin, `${tag} Brand`);
    await expect(d).toBeVisible();
    if (tab) await d.getByRole("tab", { name: tab }).click();
    return d;
  }
  await f.step("B2 brand profile: industry, city, Active, logo", async () => {
    const admin = await S.as("admin");
    const d = await openBrand(admin, "Profile");
    await d.getByLabel("Industry").selectOption({ index: 1 });
    await d.getByLabel("City").fill("Lahore");
    await d.getByLabel("Status").selectOption("active");
    await button(d, "Save", true).filter({ visible: true }).first().click();
    await toast(admin, "Brand saved");
    const logo = await makeImage(admin, "png");
    // The drawer re-renders after "Brand saved"; a file set during that re-render is lost, so retry.
    const done = admin.getByText("Logo updated").filter({ visible: true }).first();
    for (let i = 0; i < 3; i++) {
      await admin.waitForTimeout(1500);
      await d.getByLabel("Logo file").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
      if (await done.waitFor({ timeout: 30_000 }).then(() => true, () => false)) break;
    }
    await expect(done).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["brand_created"] });

  await f.step("B3 add brand member (Owner) + temp password", async () => {
    const admin = await S.as("admin");
    const d = await openBrand(admin, "Members");
    await button(d, "Add member").click();
    const m = dialog(admin, `Add member to ${tag} Brand`);
    await m.getByLabel("Full name").fill(`${tag} Owner`);
    await m.getByLabel("Login email").fill(emailFor(info, "brand"));
    await m.getByLabel("Role in the brand").selectOption("owner");
    await button(m, "Create login").click();
    const { password } = await takeTempPassword(admin);
    f.set("temp_brand", password);
    await expect(d.getByText(/has not changed temp password/i)).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["brand_created"] });
  await f.step("B3 brand first login → Hi, nothing waiting", async () => {
    const brand = await S.raw("brand");
    f.current = brand;
    await firstLogin(brand, emailFor(info, "brand"), f.need("temp_brand"), NEW_PASSWORD);
    f.set("pw_brand", NEW_PASSWORD);
    await expect(brand).toHaveURL(/\/app\/brand$/);
    await expect(brand.getByText(/Hi, E2E-/)).toBeVisible();
    await expect(brand.getByText("Nothing waiting for you. You are all caught up.")).toBeVisible();
  }, { needs: ["temp_brand"] });

  await f.step("B4 brand services: none active, locked cards, no prices", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/services");
    await expect(brand.getByText("No active services yet.")).toBeVisible();
    await expect(brand.getByText("Available for you")).toBeVisible();
    await expect(brand.getByRole("button", { name: /Request a quote/ }).filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByRole("button", { name: /See a demo/ }).filter({ visible: true }).first()).toBeVisible();
    expect(await brand.locator("main").innerText()).not.toMatch(/PKR|Rs\.?\s?\d/);
  }, { needs: ["pw_brand"] });
  await f.step("B4 admin edits Social media teaser", async () => {
    const admin = await S.as("admin");
    const d = await openBrand(admin, "Services");
    const row = d.locator("li").filter({ hasText: "Social media" }).first();
    await button(row, "Edit teaser").click();
    const t = dialog(admin, /^Teaser: Social Media/);
    await t.getByLabel("Headline").fill(`${tag} teaser headline`);
    await t.getByLabel("Body").fill("E2E teaser body");
    const sw = t.getByRole("switch", { name: "Show this teaser to the brand" });
    if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
    await button(t, "Save teaser").click();
    await toast(admin, "Teaser saved");
    await admin.keyboard.press("Escape");
  }, { needs: ["brand_created"] });
  await f.step("B4 brand: teaser card first, Request a quote → requested", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/services");
    const head = brand.getByText(`${tag} teaser headline`);
    await expect(head).toBeVisible();
    const cta = brand.getByRole("button", { name: /Request a quote|See a demo/ }).first();
    await cta.click();
    const d = dialog(brand);
    await d.getByLabel(/Anything we should know/).fill("E2E request");
    await button(d, "Send request").click();
    await toast(brand, "We'll message you within a day.");
    await expect(brand.getByText("Requested ✓ · We'll message you within a day").filter({ visible: true }).first()).toBeVisible();
    f.set("requested", "1");
  }, { needs: ["pw_brand"] });
  await f.step("B4 admin: new lead with source Locked service", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/brands?tab=leads");
    await admin.getByLabel("Source").selectOption({ label: "Locked service" });
    await expect(admin.getByText(`${tag} Brand`).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["requested"] });

  await f.step("B5 admin activates Influencer marketing", async () => {
    const admin = await S.as("admin");
    const d = await openBrand(admin, "Services");
    await d.getByLabel("Influencer marketing status").selectOption("active");
    await toast(admin, "Influencer marketing: Active");
    await admin.keyboard.press("Escape");
  }, { needs: ["brand_created"] });
  const saveProject = (admin: Page) => {
    const path = new URL(admin.url()).pathname;
    f.set("project_url", path);
    f.set("project_id", path.split("/").pop());
    f.set("project_title", `${tag} Lawn launch`);
  };
  await f.step("B5 new project wizard: Details → Next opens the Brief step", async () => {
    const admin = await S.as("admin");
    if (f.state.wizard_bug) throw new Error(f.state.wizard_bug); // dev resume: do not make another project
    await admin.goto("/app/admin/projects");
    await button(admin, /New project/).filter({ visible: true }).first().click();
    const d = dialog(admin);
    await d.getByRole("combobox").fill(`${tag} Brand`);
    await admin.getByRole("option", { name: new RegExp(`${tag} Brand`) }).filter({ visible: true }).first().click();
    await button(d, "Next").click();
    await d.getByLabel("Service").selectOption({ label: "Influencer marketing" });
    await button(d, "Next").click();
    await d.getByLabel("Title").fill(`${tag} Lawn launch`);
    await d.getByLabel("Start date").fill(today());
    await d.getByLabel("Due date").fill(addDays(30));
    await button(d, "Next").click();
    // wait until it is clear which way it went: the Brief step, or a project page (the app bug)
    const onProject = /\/app\/admin\/projects\/[0-9a-f-]{36}/;
    await expect(d.getByLabel("Product").or(admin.getByRole("heading", { name: `${tag} Lawn launch` }))).toBeVisible({ timeout: 60_000 });
    // the bug's submit can land a few seconds after the Brief step shows
    await admin.waitForURL(onProject, { timeout: 8_000 }).catch(() => undefined);
    if (onProject.test(admin.url()) || (await admin.getByRole("heading", { name: `${tag} Lawn launch` }).isVisible())) {
      await expect(admin).toHaveURL(onProject);
      saveProject(admin); // created anyway: the rest of the flow uses it
      const msg =
        "Clicking Next on step 3 (Details) created the project at once: no Brief step, no 'Show to brand' switch. The project was saved with an empty brief and hidden from the brand.";
      f.set("wizard_bug", msg);
      throw new Error(msg);
    }
try {
      await d.getByLabel("Product").fill("Lawn 3pc");
      await d.getByLabel("Goal").fill("Launch awareness");
      await d.getByRole("checkbox", { name: "Instagram" }).check();
      await d.getByLabel("Number of creators").fill("3");
      await d.getByLabel("Budget for creator fees (PKR)").fill("150000");
      const sw = d.getByRole("switch", { name: "Show to brand" });
      if ((await sw.getAttribute("aria-checked")) !== "true") await sw.click();
      await button(d, "Create project").click();
      await toast(admin, "Project created");
      await expect(admin).toHaveURL(/\/app\/admin\/projects\/[0-9a-f-]{36}/);
      saveProject(admin);
    } catch (e) {
      // the late submit of the app bug can land while filling the brief: keep the project anyway
      if (onProject.test(admin.url())) saveProject(admin);
      throw e;
    }
  }, {
    needs: ["brand_created"],
    cause:
      "App bug (NewProjectDialog): the Next and Create project buttons share one DOM slot without keys. Next's async onClick sets the last step, the same <button> becomes type=submit before the click's default action runs, and the form submits. Give the two buttons different keys, or preventDefault in Next.",
  });
  await f.step("B5 Overview: Visible to brand on, status Active", async () => {
    const admin = await S.as("admin");
    await admin.goto(f.need("project_url"));
    await admin.getByRole("tab", { name: "Overview" }).click();
    const vis = admin.getByRole("switch", { name: "Visible to brand" });
    if ((await vis.getAttribute("aria-checked")) !== "true") {
      await vis.click();
      await toast(admin, "Brand can see this project");
    }
    await admin.getByLabel("Status", { exact: true }).first().selectOption("active");
    await toast(admin, "Status updated");
  }, { needs: ["project_url"] });
  await f.step("B5 stage bar → Shortlist → Move", async () => {
    const admin = await S.as("admin");
    await admin.goto(f.need("project_url"));
    await admin.getByRole("button", { name: /Shortlist/ }).filter({ visible: true }).first().click();
    await button(dialog(admin, "Move stage?"), "Move").click();
    await toast(admin, "Moved to Shortlist");
  }, { needs: ["project_url"] });
  await f.step("B5 brand sees the project: home + campaign page", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand");
    await expect(brand.getByText(f.need("project_title")).filter({ visible: true }).first()).toBeVisible();
    await brand.goto(`/app/brand/campaigns/${f.need("project_id")}`);
    await expect(brand.getByText("Mira will add creators here.")).toBeVisible();
  }, { needs: ["project_id", "pw_brand"] });

  await S.close();
  f.done();
});
