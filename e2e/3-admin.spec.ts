/**
 * Flow C (admin daily work): Today list, inbox + masking, notifications, leads pipeline,
 * money fee rules / void. Works only on E2E rows made by 1-journey and 2-campaign.
 * "Mark all read" is not clicked: it would also mark the admin's real notifications read.
 */
import { expect, test, type Page } from "@playwright/test";
import {
  addDays,
  button,
  dialog,
  emailFor,
  Flow,
  rowOf,
  Sessions,
  toast,
  today,
} from "./support/flow";
import { pdfWithMetadata } from "./support/files";

test("C: admin daily work", async ({ browser }, info) => {
  const f = new Flow("C", info);
  const S = new Sessions(browser, info, f);
  const s = f.state;
  const tag = s.tag ?? "";

  async function newInvoice(admin: Page, project: "none" | "project") {
    await admin.goto("/app/admin/money?tab=invoices");
    await button(admin, "New invoice").click();
    const d = dialog(admin, "New invoice");
    await d.getByRole("combobox").first().fill(`${tag} Brand`);
    await admin.getByRole("option", { name: new RegExp(`${tag} Brand`) }).filter({ visible: true }).first().click();
    if (project === "none") await d.getByLabel("Project").selectOption({ label: "No project (retainer / other)" });
    else await d.getByLabel("Project").selectOption({ label: f.need("project_title") });
    await button(d, "Create draft").click();
    await toast(admin, "Draft created");
    return dialog(admin, "Invoice");
  }
  async function addLine(inv: ReturnType<typeof dialog>, kind: string, desc: string, price: string) {
    await inv.getByLabel("Kind").last().selectOption({ label: kind });
    await inv.getByLabel(/^Description/).last().fill(desc);
    await inv.getByLabel("Price (PKR)").last().fill(price);
    await button(inv, "Add line").click();
    await expect(inv.getByText(desc).filter({ visible: true }).first()).toBeVisible();
  }
  const term = (inv: ReturnType<typeof dialog>, label: string | RegExp) =>
    inv.locator("dt").filter({ hasText: label }).first().locator("xpath=following-sibling::dd[1]");

  // ---------------- C1 ----------------
  await f.step("C1 Today: New for you + Overdue and due", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin");
    await expect(admin.getByRole("heading", { name: "Today" })).toBeVisible();
    await expect(admin.getByRole("heading", { name: "New for you" })).toBeVisible();
    await expect(admin.getByRole("heading", { name: "Overdue and due" })).toBeVisible();
  });
  await f.step("C1 make due items: lead follow-up today, invoice due yesterday, payout due today", async () => {
    const admin = await S.as("admin");
    // Lead with follow-up today
    await admin.goto("/app/admin/brands?tab=leads");
    await button(admin, "New lead").click();
    const l = dialog(admin, "New lead");
    await l.getByLabel("Name", { exact: true }).fill(`${tag} Due Lead`);
    await l.getByLabel("Company").fill(`${tag} Due Co`);
    await l.getByLabel("Email").fill(emailFor(info, "duelead"));
    await l.getByLabel("Next follow-up").fill(today());
    await button(l, "Add lead").click();
    await toast(admin, "Lead added");
    await admin.keyboard.press("Escape");
    // Invoice issued yesterday-due
    const inv = await newInvoice(admin, "none");
    await addLine(inv, "Service", "E2E retainer", "10000");
    await button(inv, "Issue", true).click();
    const d = dialog(admin, "Issue this invoice?");
    await d.getByLabel("Issue date").fill(addDays(-3));
    await d.getByLabel("Due date").fill(addDays(-1));
    await button(d, "Issue invoice").click();
    const issued = admin.getByText(/^Issued MIRA-\d{4}-\d+/).first();
    await expect(issued).toBeVisible();
    f.set("overdue_invoice", (await issued.innerText()).match(/MIRA-\d{4}-\d+/)![0]);
    await admin.keyboard.press("Escape");
    // Payout due today
    await admin.goto("/app/admin/money?tab=payouts");
    await button(admin, "New payout").click();
    const p = dialog(admin, "New payout");
    await p.getByRole("combobox").first().fill(f.need("code_b"));
    await admin.getByRole("option", { name: new RegExp(f.need("code_b")) }).filter({ visible: true }).first().click();
    await p.getByLabel("Amount (PKR)").fill("1000");
    await p.getByLabel("Due date").fill(today());
    await p.getByLabel("Note (Mira only)").fill("E2E payout due today");
    await button(p, "Add payout").click();
    await toast(admin, "Payout added");
    f.set("due_made", "1");
  }, { needs: ["code_b", "tag"] });
  await f.step("C1 Today shows follow-ups, overdue invoices and payouts due with links", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin");
    await expect(admin.getByRole("link", { name: /^Lead follow-ups due \d+/ })).toBeVisible();
    await expect(admin.getByRole("link", { name: /^Invoices overdue \d+/ })).toBeVisible();
    await expect(admin.getByRole("link", { name: /^Creator payouts due \d+/ })).toBeVisible();
    await admin.getByRole("link", { name: /^Creator payouts due/ }).click();
    await expect(admin).toHaveURL(/\/app\/admin\/money\?tab=payouts/);
    await expect(admin.getByRole("tab", { name: "Payouts", selected: true })).toBeVisible();
  }, { needs: ["due_made"] });

  // ---------------- C2 / C3 ----------------
  await f.step("C2 admin opens brand thread from brand drawer, sends a message with a PDF", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/brands?tab=brands");
    await admin.getByRole("searchbox").first().fill(`${tag} Brand`);
    await admin.getByRole("button", { name: new RegExp(`^${tag} Brand`) }).filter({ visible: true }).first().click();
    await button(dialog(admin, `${tag} Brand`), "Message").filter({ visible: true }).first().click();
    await expect(admin).toHaveURL(/\/app\/admin\/inbox\/[0-9a-f-]{36}/);
    f.set("brand_thread", new URL(admin.url()).pathname);
    // the brand drawer stays open over the inbox after "Message" (it hides the composer): close it
    if (await admin.getByRole("dialog").count()) {
      f.set("drawer_stays_open", "1");
      await admin.keyboard.press("Escape");
      await expect(admin.getByRole("dialog")).toHaveCount(0);
    }
    await expect(admin.getByRole("region", { name: /^Conversation/ }).filter({ visible: true }).first()).toBeVisible();
    await admin.waitForTimeout(1500); // the composer remounts once the thread has loaded
    await admin.locator('input[type="file"]').setInputFiles({ name: "rate-sheet.pdf", mimeType: "application/pdf", buffer: pdfWithMetadata("Mira") });
    await admin.getByRole("textbox", { name: "Message", exact: true }).fill(`${tag} hello from Mira`);
    await expect(admin.getByRole("textbox", { name: "Message", exact: true })).toHaveValue(`${tag} hello from Mira`);
    await button(admin, "Send", true).click();
    await expect(admin.getByText(`${tag} hello from Mira`).filter({ visible: true }).first()).toBeVisible();
    // the message shows at once (optimistic); wait until the upload + save finished before leaving
    await expect(admin.getByText("Sending…")).toHaveCount(0, { timeout: 60_000 });
    await admin.reload();
    await expect(admin.getByText(`${tag} hello from Mira`).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["tag"] });
  await f.step("C2 inbox search finds the brand thread; filters Brands / Creators / Unread", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/inbox");
    for (const chip of ["All", "Brands", "Creators", "Unread"]) await expect(admin.getByRole("button", { name: new RegExp(`^${chip}`) }).or(admin.getByRole("radio", { name: new RegExp(`^${chip}`) })).filter({ visible: true }).first()).toBeVisible();
    await admin.getByLabel("Search conversations").fill(tag);
    await expect(admin.getByText(`${tag} Brand`).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["brand_thread"] });
  await f.step("C2 brand sees the message (Mira team thread)", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/messages");
    await expect(brand.getByText(`${tag} hello from Mira`).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  }, { needs: ["brand_thread", "pw_brand"] });
  await f.step("C3 brand message with contact details is masked for the brand", async () => {
    const brand = await S.as("brand");
    await brand.goto("/app/brand/messages");
    await brand.getByRole("textbox", { name: "Message", exact: true }).fill("call me 0300 1234567 or test@x.com, insta @mybrand, https://mysite.pk");
    await button(brand, "Send", true).click();
    await expect(brand.getByText("[hidden by Mira]").filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText("Contact details hidden").filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText("Contact details are hidden. Mira handles all coordination.")).toBeVisible();
    for (const raw of ["0300 1234567", "test@x.com", "@mybrand", "mysite.pk"]) await expect(brand.getByText(raw)).toHaveCount(0);
    f.set("masked_sent", "1");
  }, { needs: ["brand_thread", "pw_brand"] });
  await f.step("C3 admin sees Masked · view original → original text", async () => {
    const admin = await S.as("admin");
    await admin.goto(f.need("brand_thread"));
    await admin.getByText("Masked · view original").last().click();
    await expect(admin.getByText(/call me 0300 1234567 or test@x\.com/).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["masked_sent"] });

  // ---------------- C4 ----------------
  await f.step("C4 bell: clicking an E2E notification opens it and marks it read", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin");
    await expect(admin).toHaveURL(/\/app\/admin$/);
    await admin.getByRole("button", { name: /^Notifications/ }).filter({ visible: true }).first().click();
    const menu = admin.getByRole("dialog", { name: /Notifications/ });
    // Several notifications can share a title: count this run's unread ones instead.
    const ours = menu.getByRole("button").filter({ hasText: new RegExp(`${tag}|${s.code_a}`) });
    const first = ours.filter({ hasText: "unread" }).first();
    await expect(first).toBeVisible();
    // The line naming this run's code/tag identifies the item (titles repeat, the list can grow).
    const lines = (await first.innerText()).split("\n").filter((l) => l.trim() && !/unread/i.test(l));
    const key = lines.find((l) => l.includes(tag) || l.includes(s.code_a)) ?? lines[0];
    const unread = ours.filter({ hasText: key }).filter({ hasText: "unread" });
    const before = await unread.count();
    await first.click();
    await expect(admin).not.toHaveURL(/\/app\/admin$/);
    // At 390px the opened item (e.g. a thread) is full screen and covers the header: go back
    // in history (no reload, so the mark-read request is not cut off).
    await admin.goBack();
    await expect(admin).toHaveURL(/\/app\/admin$/);
    await admin.getByRole("button", { name: /^Notifications/ }).filter({ visible: true }).first().click();
    await expect(ours.first()).toBeVisible();
    await expect(unread).toHaveCount(before - 1);
    await expect(ours.filter({ hasText: key }).first()).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["tag"] });
  f.skip("C4 Mark all read clears the count", "not run: it would also mark the admin's real DEV notifications read (rule: touch only E2E rows)");

  // ---------------- C5 ----------------
  await f.step("C5 leads filters change the list (status / source / service)", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/brands?tab=leads");
    await admin.getByRole("searchbox").first().fill(tag).catch(() => undefined);
    await admin.getByLabel("Source").selectOption({ label: "Locked service" });
    await expect(admin.getByText(`${tag} Brand`).filter({ visible: true }).first()).toBeVisible();
    await expect(admin.getByText(`${tag} Due Co`)).toHaveCount(0);
    await admin.getByLabel("Source").selectOption({ index: 0 });
    await admin.getByLabel("Service").selectOption({ label: "Influencer marketing" });
    await expect(admin.getByText(`${tag} Due Co`)).toHaveCount(0);
  }, { needs: ["due_made"] });
  await f.step("C5 move a lead New → Contacted → Demo booked → Proposal sent → Lost", async () => {
    const admin = await S.as("admin");
    for (const st of ["contacted", "demo_booked", "proposal_sent", "lost"]) {
      await admin.goto("/app/admin/brands?tab=leads");
      await admin.getByRole("button", { name: new RegExp(`^${tag} Due Co`) }).filter({ visible: true }).first().click();
      const d = dialog(admin).filter({ hasText: `${tag} Due Co` });
      await d.getByLabel("Status").selectOption(st);
      await button(d, "Save", true).click();
      await toast(admin, "Lead saved");
    }
    await admin.getByRole("button", { name: new RegExp(`^${tag} Due Co`) }).filter({ visible: true }).first().click();
    const d = dialog(admin).filter({ hasText: `${tag} Due Co` });
    await expect(d.getByRole("textbox", { name: "Name" })).toHaveCount(0);
    await admin.keyboard.press("Escape");
  }, { needs: ["due_made"] });

  // ---------------- C6 ----------------
  await f.step("C6 fee rules: 1,00,000 → Mira 20,000, total 1,20,000; 60,000 → 20,000 min", async () => {
    const admin = await S.as("admin");
    const inv = await newInvoice(admin, "none");
    await addLine(inv, "Creator fee", "E2E fee line", "100000");
    await expect(term(inv, /Mira fee/)).toHaveText(/20,000/);
    await expect(term(inv, "Total")).toHaveText(/1,20,000/);
    await addLine(inv, "Creator fee", "E2E fee line 2", "60000");
    await expect(term(inv, "Creator fees")).toHaveText(/1,60,000/);
    await expect(term(inv, /Mira fee/)).toHaveText(/32,000/);
    f.set("fee_invoice", "1");
  }, { needs: ["tag"] });
  await f.step("C6 remove a creator-fee line → totals drop (60,000 → Mira fee 20,000 min, total 80,000)", async () => {
    const admin = await S.as("admin");
    const inv = dialog(admin, "Invoice");
    await inv.getByRole("button", { name: "Remove E2E fee line", exact: true }).click();
    await expect(inv.getByText("E2E fee line", { exact: true })).toHaveCount(0);
    await expect(term(inv, "Creator fees")).toHaveText(/60,000/);
    await expect(term(inv, /Mira fee/)).toHaveText(/20,000/);
    await expect(term(inv, "Total")).toHaveText(/80,000/);
  }, { needs: ["fee_invoice"] });
  await f.step("C6 override without reason refused; with reason saved", async () => {
    const admin = await S.as("admin");
    const inv = dialog(admin, "Invoice");
    await inv.getByLabel("Mira fee override (PKR)").fill("15000");
    await button(inv, "Save", true).click();
    await expect(inv.getByText("Give a reason for the Mira fee override.")).toBeVisible();
    await inv.getByLabel("Override reason (Mira only)").fill("Launch discount");
    await button(inv, "Save", true).click();
    await toast(admin, "Invoice saved");
    await expect(inv.getByText(/Mira fee \(override\)/).filter({ visible: true }).first()).toBeVisible();
    await expect(term(inv, "Total")).toHaveText(/75,000/);
  }, { needs: ["fee_invoice"] });
  await f.step("C6 discount larger than total refused", async () => {
    const admin = await S.as("admin");
    const inv = dialog(admin, "Invoice");
    await inv.getByLabel("Discount (PKR)").fill("999999");
    await button(inv, "Save", true).click();
    await toast(admin, "The discount is larger than the invoice.");
    await inv.getByLabel("Discount (PKR)").fill("0");
    await admin.keyboard.press("Escape");
  }, { needs: ["fee_invoice"] });
  await f.step("C6 remove a line and add another straight away → totals match the lines", async () => {
    const admin = await S.as("admin");
    const inv = await newInvoice(admin, "none");
    await addLine(inv, "Creator fee", "E2E quick line 1", "100000");
    await expect(term(inv, "Creator fees")).toHaveText(/1,00,000/);
    // Like a fast user: remove, then add the next line without waiting for the save.
    await inv.getByRole("button", { name: "Remove E2E quick line 1", exact: true }).click();
    await addLine(inv, "Creator fee", "E2E quick line 2", "60000");
    await admin.waitForTimeout(3000);
    await admin.keyboard.press("Escape");
    // Reopen from the database: the stored totals must match the one line left.
    await admin.goto("/app/admin/money?tab=invoices");
    await admin.getByLabel("Status").first().selectOption({ label: "Draft" });
    const newest = rowOf(admin, `${tag} Brand`).first();
    await newest.getByRole("button").filter({ visible: true }).first().click();
    const again = dialog(admin, "Invoice");
    await expect(again.getByText("E2E quick line 2").filter({ visible: true }).first()).toBeVisible();
    await expect(again.getByText("E2E quick line 1")).toHaveCount(0);
    await expect(term(again, "Creator fees")).toHaveText(/^PKR 60,000$/);
    await expect(term(again, "Total")).toHaveText(/^PKR 80,000$/);
    await admin.keyboard.press("Escape");
  }, {
    needs: ["tag"],
    cause:
      "App bug (database race): removing a line and adding another quickly runs two recalc_invoice calls in parallel transactions; recalc_invoice reads the invoice without SELECT … FOR UPDATE, so the later commit stores totals from a snapshot that still has the removed line (seen on DEV: creator_fees_total 160000 / total 192000 with only a 60,000 line). Lock the invoice row in recalc_invoice.",
  });
  await f.step("C6 issued invoice with a payment: Void disabled (void its payments first)", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await admin.getByText(f.need("overdue_invoice")).filter({ visible: true }).first().click();
    const inv = dialog(admin, "Invoice");
    await inv.getByLabel("Amount (PKR)").fill("1000");
    await button(inv, "Record payment", true).click();
    await toast(admin, "Payment recorded");
    await expect(inv.getByText(/Void its payments first/)).toBeVisible();
    await expect(button(inv, "Void", true).last()).toBeDisabled();
    await expect(button(inv, "Void + new draft")).toBeDisabled();
  }, { needs: ["overdue_invoice"] });
  await f.step("C6 void the payment, then Void + new draft → old Void, new draft opens", async () => {
    // Opens the invoice itself (no reliance on the previous step's open drawer).
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await admin.getByText(f.need("overdue_invoice")).filter({ visible: true }).first().click();
    const inv = dialog(admin, "Invoice");
    // `has` is matched inside each list item, so it must not start from the dialog.
    const voidBtn = admin.getByRole("button", { name: "Void", exact: true });
    await inv.getByRole("listitem").filter({ hasText: /PKR 1,000/ }).filter({ has: voidBtn })
      .filter({ visible: true }).first().getByRole("button", { name: "Void", exact: true }).click();
    const r = dialog(admin, "Void this payment?");
    await r.getByLabel("Reason").fill("E2E test void");
    await button(r, /Void/).last().click();
    await toast(admin, "Payment voided");
    await button(inv, "Void + new draft").click();
    const r2 = dialog(admin, "Void and create a new draft?");
    await r2.getByLabel("Reason").fill("E2E test copy");
    await button(r2, "Void and copy").click();
    await expect(dialog(admin, "Invoice").getByText("Draft").filter({ visible: true }).first()).toBeVisible();
    await admin.keyboard.press("Escape");
    await admin.goto("/app/admin/money?tab=invoices");
    await expect(rowOf(admin, f.need("overdue_invoice")).getByText("Void")).toBeVisible();
    const brand = await S.as("brand");
    await brand.goto("/app/brand/invoices");
    await expect(rowOf(brand, f.need("overdue_invoice")).getByText("Void")).toBeVisible();
  }, { needs: ["overdue_invoice"] });
  f.skip("C6 D-18 warning on Mark paid", "checked in 2-campaign (step 'A12 D-18 warning') before the project's invoice exists");

  await S.close();
  f.done();
});
