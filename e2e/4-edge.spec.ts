/**
 * Flow D (edge and negative cases). Creator-draft bad inputs (Dropbox link, 12 MB JPG, renamed
 * MP4) run inside 2-campaign while the upload dialog is open; D9 (PWA install / update) needs a
 * real phone and a deployed build and is listed as manual.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  addDays,
  button,
  captureResponses,
  dialog,
  emailFor,
  expectNoLeak,
  Flow,
  login,
  NEW_PASSWORD,
  RUN,
  findRow,
  rowOf,
  Sessions,
  toast,
  today,
} from "./support/flow";
import { fakeMp4, makeImage, pdfWithMetadata } from "./support/files";

test("D: edge and negative cases", async ({ browser }, info) => {
  const f = new Flow("D", info);
  const S = new Sessions(browser, info, f);
  const s = f.state;
  const tag = s.tag ?? "";
  const secrets = () =>
    ["a", "b", "c"].flatMap((k) => [s[`name_${k}`], s[`handle_${k}`], emailFor(info, k)]).filter(Boolean) as string[];

  // ---------------- D1 accounts and routes ----------------
  await f.step("D1 brand opening /app/admin and /app/creator/tasks → back to /app/brand", async () => {
    const brand = await S.as("brand");
    for (const url of ["/app/admin", "/app/creator/tasks"]) {
      await brand.goto(url);
      await expect(brand).toHaveURL(/\/app\/brand$/);
    }
  }, { needs: ["pw_brand"] });
  await f.step("D1 creator opening /app/brand/approvals and /app/admin/money → /app/creator", async () => {
    const p = await S.as("a");
    for (const url of ["/app/brand/approvals", "/app/admin/money", "/app/brand/team"]) {
      await p.goto(url);
      await expect(p).toHaveURL(/\/app\/creator$/);
    }
  }, { needs: ["pw_a"] });
  await f.step("D1 logged out /app/brand/invoices → /login?next=…, then lands there", async () => {
    const p = await S.anon();
    f.current = p;
    await p.goto("/app/brand/invoices");
    await expect(p).toHaveURL(/\/login\?next=%2Fapp%2Fbrand%2Finvoices|\/login\?next=\/app\/brand\/invoices/);
    await p.getByLabel("Email").fill(emailFor(info, "brand"));
    await p.getByLabel("Password", { exact: true }).fill(f.need("pw_brand"));
    await button(p, "Log in").click();
    await expect(p).toHaveURL(/\/app\/brand\/invoices$/);
  }, { needs: ["pw_brand"] });
  await f.step("D1 /login?next=https://evil.com is ignored", async () => {
    const p = await S.anon();
    f.current = p;
    await p.goto("/login?next=https://evil.com");
    await p.getByLabel("Email").fill(emailFor(info, "brand"));
    await p.getByLabel("Password", { exact: true }).fill(f.need("pw_brand"));
    await button(p, "Log in").click();
    await expect(p).toHaveURL(/localhost:5173\/app\/brand$/);
  }, { needs: ["pw_brand"] });
  await f.step("D1 /app/brand/nope → in-app not found with menus", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/nope");
    await expect(brand.getByText("This page doesn't exist.")).toBeVisible();
    await expect(brand.getByRole("link", { name: /Approvals|Home/ }).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["pw_brand"] });

  const signup = async (who: string) => {
    const p = await S.raw(`signup-${who}`);
    f.current = p;
    await p.goto("/signup");
    await p.getByLabel("Your name").fill(`${tag} Signup ${who}`);
    await p.getByLabel("Email").fill(emailFor(info, `signup${who}`));
    await p.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
    await p.getByRole("radio", { name: "I'm a brand" }).check({ force: true });
    await button(p, "Create account").click();
    await expect(p.getByText("Your account is being reviewed.").or(p.getByText("Check your email"))).toBeVisible({ timeout: 30_000 });
    if (await p.getByText("Check your email").isVisible()) throw new Error("Signup asks to confirm the email (DEV 'Confirm email' is on), so /pending cannot be reached in a test");
    await expect(p).toHaveURL(/\/pending/);
    f.set(`signup_${who}`, "1");
    return p;
  };
  await f.step("D1 /signup as a new brand person → /pending; /app/... also /pending", async () => {
    const p = await signup("1");
    await p.goto("/app/brand");
    await expect(p).toHaveURL(/\/pending/);
  }, { needs: ["tag"] });
  await f.step("D1 approve pending signup without a brand → Pick the brand…", async () => {
    await signup("2");
    const admin = await S.as("admin");
    await admin.goto("/app/admin/settings?tab=accounts");
    const row = await findRow(admin, emailFor(info, "signup2"));
    await row.getByRole("button", { name: "Approve" }).click();
    const d = dialog(admin);
    await button(d, "Approve", true).click();
    await expect(admin.getByText("Pick the brand this person belongs to.")).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["tag"] });
  await f.step("D1 reject pending account (confirm) → that person sees Account suspended", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/settings?tab=accounts");
    const row = await findRow(admin, emailFor(info, "signup1"));
    await row.getByRole("button", { name: "Reject", exact: true }).click();
    await button(dialog(admin, /^Reject /), "Reject", true).click();
    await toast(admin, "Account rejected");
    const p = await S.raw("signup-1");
    f.current = p;
    await p.goto("/app/brand");
    await expect(p.getByText("Account suspended")).toBeVisible();
    await expect(button(p, /Log out/)).toBeVisible();
  }, { needs: ["signup_1"] });
  await f.step("D1 suspend a logged-in creator → next tap shows Account suspended; reactivate", async () => {
    const k = await S.as("k");
    await k.goto("/app/creator");
    const admin = await S.as("admin");
    await admin.goto("/app/admin/creators?tab=creators");
    await admin.getByLabel("Search creators").fill(f.need("code_k"));
    await admin.getByRole("button", { name: new RegExp(`^${f.need("code_k")}`) }).filter({ visible: true }).first().click();
    const d = dialog(admin, `Creator ${f.need("code_k")}`);
    await d.getByRole("button", { name: new RegExp(`^Suspend ${f.need("code_k")}`) }).click();
    await button(dialog(admin, /^Suspend /), "Suspend", true).click();
    await toast(admin, "Login suspended");
    f.current = k;
    await k.goto("/app/creator/tasks");
    await expect(k.getByText("Account suspended")).toBeVisible({ timeout: 60_000 });
    f.current = admin;
    await d.getByRole("button", { name: new RegExp(`^Reactivate ${f.need("code_k")}`) }).click();
    await button(dialog(admin, /^Reactivate /), "Reactivate", true).click();
    await toast(admin, "Login reactivated");
    const again = await S.anon();
    await login(again, emailFor(info, "k"), f.need("pw_k"));
    await expect(again).toHaveURL(/\/app\/creator/);
  }, { needs: ["pw_k", "code_k"] });

  // ---------------- D2 duplicates ----------------
  await f.step("D2 same locked service requested twice (stale tab) → Already requested", async () => {
    const brand = await S.as("brand");
    const second = await brand.context().newPage();
    await brand.goto("/app/brand/services");
    await second.goto("/app/brand/services");
    const cta = (p: Page) => p.getByRole("button", { name: /^Request a quote: UGC/ });
    await cta(brand).click();
    await button(dialog(brand), "Send request").click();
    await toast(brand, "We'll message you within a day.");
    f.current = second;
    await cta(second).click();
    await button(dialog(second), "Send request").click();
    await toast(second, "Already requested. We'll message you within a day.");
    await second.close();
    f.current = brand;
  }, { needs: ["pw_brand"] });
  f.skip("D2 /brief twice within 10 minutes → one lead", "website submit blocked by design (option a: real Turnstile secret on DEV)");
  await f.step("D2 double-click Issue invoice / Record payment → one invoice, one payment", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await button(admin, "New invoice").click();
    const n = dialog(admin, "New invoice");
    await n.getByRole("combobox").first().fill(`${tag} Brand`);
    await admin.getByRole("option", { name: new RegExp(`${tag} Brand`) }).filter({ visible: true }).first().click();
    await n.getByLabel("Project").selectOption({ label: "No project (retainer / other)" });
    await button(n, "Create draft").click();
    const inv = dialog(admin, "Invoice");
    await inv.getByLabel("Kind").last().selectOption({ label: "Service" });
    await inv.getByLabel(/^Description/).last().fill("E2E double-click line");
    await inv.getByLabel("Price (PKR)").last().fill("5000");
    await button(inv, "Add line").click();
    await button(inv, "Issue", true).click();
    const d = dialog(admin, "Issue this invoice?");
    await d.getByLabel("Issue date").fill(today());
    await d.getByLabel("Due date").fill(addDays(7));
    await button(d, "Issue invoice").dblclick();
    await expect(inv.getByText(/^MIRA-\d{4}-\d+$/)).toHaveCount(1);
    await admin.waitForTimeout(1500);
    f.set("dbl_error", (await admin.getByText(/only drafts can be issued|could not|something went wrong/i).count()) ? "1" : "0");
    await inv.getByLabel("Amount (PKR)").fill("1000");
    await button(inv, "Record payment", true).dblclick();
    await toast(admin, "Payment recorded");
    await admin.waitForTimeout(2000);
    await expect(inv.getByRole("heading", { name: "Payments" }).locator("xpath=following-sibling::ul[1]/li")).toHaveCount(1);
    await admin.keyboard.press("Escape");
  }, { needs: ["tag"] });
  await f.step("D2 double-click Issue invoice shows no error to the admin", async () => {
    if (f.need("dbl_error") === "1") throw new Error("An error toast appeared after the double-click (the second admin_issue_invoice call got 'only drafts can be issued'); still only one invoice was issued");
  }, {
    needs: ["dbl_error"],
    cause: "The Issue invoice button stays enabled until the first RPC returns, so a double-click sends two calls; the DB refuses the second (no duplicate), but the admin sees an error toast.",
  });

  // ---------------- D3 bad input ----------------
  await f.step("D3 /brief WhatsApp 12345 / +44 → Pakistani number message", async () => {
    const p = await S.anon();
    f.current = p;
    await p.goto("/brief");
    for (const bad of ["12345", "+44 7700 900000"]) {
      await p.getByLabel("WhatsApp number").fill(bad);
      await button(p, "Send brief").click();
      await expect(p.getByText("Enter a Pakistani WhatsApp number, e.g. 0300 1234567").filter({ visible: true }).first()).toBeVisible();
    }
  });
  await f.step("D3 admin Add file with http:// Drive link → Drive error; renamed MP4 refused", async () => {
    const admin = await S.as("admin");
    await admin.goto(f.need("project_url"));
    await admin.getByRole("tab", { name: "Deliverables", exact: true }).click();
    await admin.getByRole("button", { name: /Reel/ }).filter({ visible: true }).first().click();
    const d = dialog(admin, /Reel/);
    await d.getByRole("tab", { name: "Files" }).click();
    await d.getByLabel(/Google Drive link/).last().fill("http://drive.google.com/file/d/abc/view");
    await button(d, "Add file").click();
    await expect(d.getByText("Paste a Google Drive link (https://drive.google.com/…).")).toBeVisible();
    await d.getByRole("button", { name: "Image / PDF" }).click();
    await d.locator('input[type="file"]').setInputFiles({ name: "clip.png", mimeType: "image/png", buffer: fakeMp4() });
    await button(d, "Add file").click();
    await expect(admin.getByText("Only JPG, PNG, WebP or PDF. Videos go on Google Drive.").or(admin.getByText("File added"))).toBeVisible();
    if (await admin.getByText("File added").isVisible()) throw new Error("A renamed MP4 (clip.png, image/png) was accepted and stored as a file");
    await admin.keyboard.press("Escape");
  }, { needs: ["project_url"] });
  await f.step("D3 brand logo 3 MB → Logo must be under 2 MB.", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/brands?tab=brands");
    await admin.getByRole("searchbox").first().fill(`${tag} Brand`);
    await admin.getByRole("button", { name: new RegExp(`^${tag} Brand`) }).filter({ visible: true }).first().click();
    const d = dialog(admin, `${tag} Brand`);
    const big = Buffer.concat([await makeImage(admin, "png"), Buffer.alloc(3 * 1024 * 1024)]);
    await d.getByLabel("Logo file").setInputFiles({ name: "big.png", mimeType: "image/png", buffer: big });
    await toast(admin, "Logo must be under 2 MB.");
    await admin.keyboard.press("Escape");
  }, { needs: ["tag"] });
  await f.step("D3 report CSV over 2 MB / .xlsx → refused", async () => {
    const admin = await S.as("admin");
    await admin.goto(f.need("project_url"));
    await admin.getByRole("tab", { name: "Reports", exact: true }).click();
    await button(admin, "New report").click();
    const n = dialog(admin, "New report");
    await n.getByLabel("Title").fill(`${tag} CSV check`);
    await n.getByLabel("Period start").fill(addDays(-1));
    await n.getByLabel("Period end").fill(today());
    await button(n, "Create report").click();
    await toast(admin, "Report created");
    await button(admin, "Import CSV").click();
    const d = dialog(admin);
    const input = d.locator('input[type="file"]');
    await input.setInputFiles({ name: "big.csv", mimeType: "text/csv", buffer: Buffer.alloc(2 * 1024 * 1024 + 10, "a") });
    await expect(d.getByText("The file is larger than 2 MB.")).toBeVisible();
    await input.setInputFiles({ name: "metrics.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from("PK\x03\x04") });
    await expect(d.getByText("Choose a .csv file.")).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["project_url"] });

  // ---------------- D4 messages ----------------
  const creatorThread = async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/messages");
    await expect(p.getByRole("region", { name: "Conversation: Mira team" })).toBeVisible();
    await p.waitForTimeout(1500); // the thread is created on first open and the composer remounts
    return p;
  };
  const send = async (p: Page, text: string) => {
    const box = p.getByRole("textbox", { name: "Message", exact: true });
    await box.fill(text);
    await expect(box).toHaveValue(text);
    await button(p, "Send", true).click();
  };
  await f.step("D4 creator contact details are masked", async () => {
    const p = await creatorThread();
    await send(p, "my number 0300 1234567, mail me at e2e@x.com, insta @mycreator");
    await expect(p.getByText("[hidden by Mira]").filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText("0300 1234567")).toHaveCount(0);
  }, { needs: ["pw_a"] });
  await f.step("D4 4,001 characters → too long", async () => {
    const p = await creatorThread();
    await p.getByRole("textbox", { name: "Message", exact: true }).fill("x".repeat(4001));
    // The composer blocks it before sending: counter turns red and Send is disabled.
    await expect(p.getByText("4,001 / 4,000")).toBeVisible();
    await expect(button(p, "Send", true)).toBeDisabled();
    await p.getByRole("textbox", { name: "Message", exact: true }).fill("");
  }, { needs: ["pw_a"] });
  await f.step("D4 6 files → Up to 5 files per message.", async () => {
    const p = await creatorThread();
    await p.getByRole("textbox", { name: "Message", exact: true }).fill("");
    const img = await makeImage(p);
    const files = Array.from({ length: 6 }, (_, i) => ({ name: `f${i}.jpg`, mimeType: "image/jpeg", buffer: img }));
    await p.locator('input[type="file"]').setInputFiles(files);
    await expect(p.getByText("Up to 5 files per message.")).toBeVisible();
  }, { needs: ["pw_a"] });
  await f.step("D4 renamed MP4 as a message attachment → refused", async () => {
    const p = await creatorThread();
    await p.reload();
    await p.locator('input[type="file"]').setInputFiles({ name: "clip.png", mimeType: "image/png", buffer: fakeMp4() });
    await p.getByRole("textbox", { name: "Message", exact: true }).fill("file test");
    await button(p, "Send", true).click();
    await expect(p.getByText("Only images (JPG, PNG, WebP) or PDFs up to 10 MB.")).toBeVisible();
  }, { needs: ["pw_a"] });
  await f.step("D4 brand attaches Ayesha-Khan-invoice.pdf → brand sees Document 1, admin the real name", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/messages");
    await brand.locator('input[type="file"]').setInputFiles({ name: "Ayesha-Khan-invoice.pdf", mimeType: "application/pdf", buffer: pdfWithMetadata("Ayesha Khan") });
    await send(brand, `${tag} file for Mira`);
    await expect(brand.getByText(`${tag} file for Mira`).filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText(/Document 1/).filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText("Ayesha-Khan-invoice.pdf")).toHaveCount(0);
    const admin = await S.as("admin");
    await admin.goto(f.need("brand_thread"));
    await expect(admin.getByText("Ayesha-Khan-invoice.pdf").filter({ visible: true }).first()).toBeVisible();
  }, {
    needs: ["pw_brand", "brand_thread"],
    cause:
      "By design in the DB, not the UI: the messages trigger (0010b_message_clock.sql) replaces the file name with 'Document N' for every non-admin sender at write time, so the real name is never stored and admin cannot see it either. flows.md D4 expects admin to see the real name.",
  });
  await f.step("D4 21 messages in one minute → too fast, text stays", async () => {
    const p = await creatorThread();
    await p.reload();
    let limited = false;
    const alert = p.getByText("You're sending too fast, wait a minute.");
    let last = "";
    for (let i = 1; i <= 25 && !limited; i++) {
      last = `E2E rate ${RUN} ${i}`;
      await send(p, last);
      // one at a time: wait until this message is in the list or the limit message shows
      await expect(p.getByRole("list", { name: "Messages" }).getByText(last, { exact: true }).or(alert).filter({ visible: true }).first()).toBeVisible();
      limited = await alert.isVisible();
    }
    await expect(alert).toBeVisible();
    await expect(p.getByRole("textbox", { name: "Message" })).toHaveValue(last);
  }, { needs: ["pw_a"] });

  // ---------------- D5 brand identity ----------------
  await f.step("D5 brand notifications use codes only", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand");
    await brand.getByRole("button", { name: /^Notifications/ }).filter({ visible: true }).first().click();
    const menu = brand.getByRole("dialog", { name: /Notifications/ });
    await expect(menu).toBeVisible();
    const text = (await menu.innerText()).toLowerCase();
    for (const x of secrets()) expect(text).not.toContain(x.toLowerCase());
    await brand.keyboard.press("Escape");
  }, { needs: ["pw_brand"] });
  await f.step("D5 guessed /kit/<token> → not found", async () => {
    const p = await S.anon();
    f.current = p;
    await p.goto("/kit/e2e-guess-0000000000000000");
    await expect(p.getByText("This media kit link is not available.", { exact: false })).toBeVisible();
  });
  await f.step("D5 brand messages: no way to pick or message a creator", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/messages");
    await expectNoLeak(brand, [...secrets(), `Creator ${s.code_a}`], "brand messages");
    await expect(brand.getByRole("button", { name: /new (message|conversation)|message creator/i })).toHaveCount(0);
  }, { needs: ["pw_brand"] });

  // ---------------- D6 creator money / staff ----------------
  await f.step("D6 creator network on Tasks/Invites: no budget, agency fee, internal notes", async () => {
    const p = await S.as("a");
    const bodies = captureResponses(p);
    await p.goto("/app/creator/tasks");
    await p.waitForTimeout(2500);
    await p.goto("/app/creator/invites");
    await p.waitForTimeout(2500);
    const bad = /"(agency_fee_pct|agency_fee|internal_notes|budget_creator_fees|creator_budget|mira_fee|invoice[a-z_]*)"\s*:/;
    const hits = bodies.filter((b) => bad.test(b.body)).map((b) => `${new URL(b.url).pathname} → ${b.body.match(bad)![0]}`);
    expect(bodies.length).toBeGreaterThan(0);
    expect(hits, "creator received money/internal fields").toEqual([]);
    const text = (await p.locator("body").innerText()).toLowerCase();
    expect(text).not.toContain(`${tag} owner`.toLowerCase());
  }, { needs: ["pw_a"] });

  // ---------------- D7 ----------------
  await f.step("D7 issued invoice: no line editing, no Save", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await rowOf(admin, /MIRA-\d{4}-\d+/).filter({ hasText: `${tag} Brand` }).first().getByRole("button").filter({ visible: true }).first().click();
    const inv = dialog(admin, "Invoice");
    await expect(button(inv, "Add line")).toHaveCount(0);
    await expect(button(inv, "Save", true)).toHaveCount(0);
    await expect(inv.getByRole("link", { name: "Open PDF" })).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["tag"] });

  // ---------------- D8 shared phone ----------------
  await f.step("D8 brand logs out on a shared device; Back shows no invoice data", async () => {
    const p = await S.raw("shared");
    f.current = p;
    await login(p, emailFor(info, "brand"), f.need("pw_brand"));
    await p.goto("/app/brand/invoices");
    await expect(p.getByText(/MIRA-\d{4}-\d+/).filter({ visible: true }).first()).toBeVisible();
    await p.getByRole("button", { name: /^(Account menu|Open menu)/ }).filter({ visible: true }).first().click();
    const logout = p.getByRole("menuitem", { name: /Log out/ }).or(p.getByRole("button", { name: /Log out/ })).filter({ visible: true }).first();
    // 390px: "Open menu" opens a drawer; Log out is in the account menu inside it
    if (!(await logout.isVisible().catch(() => false))) {
      await p.getByRole("dialog").getByRole("button", { name: /^Account menu/ }).first().click();
    }
    await logout.click();
    await expect(p).toHaveURL(/\/(login)?$|\/login/);
    await p.goBack();
    await p.waitForTimeout(1500);
    await expect(p.getByText(/MIRA-\d{4}-\d+/)).toHaveCount(0);
  }, { needs: ["pw_brand"] });
  await f.step("D8 creator logs in on the same device: no brand data", async () => {
    const p = await S.raw("shared");
    await login(p, emailFor(info, "a"), f.need("pw_a"));
    await expect(p).toHaveURL(/\/app\/creator/);
    await expectNoLeak(p, [`${tag} Owner`, "MIRA-20"], "creator after brand logout");
  }, { needs: ["pw_a"] });

  // ---------------- D9 / D10 ----------------
  f.skip("D9 PWA install (Android / iPhone) and update banner", "manual only: needs a phone and a deployed build with the service worker");
  f.skip("D10 offline page for unloaded app/website pages", "needs the production build + service worker (dev server has none; tests block service workers)");
  await f.step("D10 send a message offline → Couldn't send…, text stays", async () => {
    const p = await S.as("a");
    await p.waitForTimeout(61_000); // let the D4 rate limit window pass
    await creatorThread();
    await p.context().setOffline(true);
    await p.getByRole("textbox", { name: "Message", exact: true }).fill("E2E offline message");
    await button(p, "Send", true).click();
    await expect(p.getByText("Couldn't send. Check your connection and try again.")).toBeVisible();
    await expect(p.getByRole("textbox", { name: "Message", exact: true })).toHaveValue("E2E offline message");
    await p.context().setOffline(false);
  }, {
    needs: ["pw_a"],
    cause:
      "TanStack Query pauses mutations while the browser is offline (default networkMode 'online'), so the send never fails: the message sits at 'Sending…', the box is already cleared, and no error shows. It is sent later when the connection returns.",
  });

  await S.close();
  f.done();
});
