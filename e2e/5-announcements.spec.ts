/**
 * Flow E (announcements). Every post here targets a city that only this run's test creators have
 * (set in the first step), so no real creator or brand on DEV is ever notified. Steps that can only
 * be done by posting to everyone ("Everyone" audience, brand threads) are skipped for that reason.
 */
import { expect, test, type Page } from "@playwright/test";
import { button, dialog, emailFor, Flow, login, RUN, Sessions, Skip, toast } from "./support/flow";
import { makeImage } from "./support/files";

const REAL_USERS = "skipped: posting to 'Everyone' or 'All brands' would notify real brands and creators on DEV";

test("E: announcements", async ({ browser }, info) => {
  const f = new Flow("E", info);
  const S = new Sessions(browser, info, f);
  const s = f.state;
  const tag = s.tag ?? "";
  const p1 = info.project.name[0];
  const lhr = `e2e${RUN}${p1}lhr`.toLowerCase();
  const khi = `e2e${RUN}${p1}khi`.toLowerCase();
  const LINK = "https://example.com/e2e-announcement";
  const body = `${tag} Shoot day update: details here ${LINK}`;

  const openCreator = async (admin: Page, code: string) => {
    await admin.goto("/app/admin/creators?tab=creators");
    await admin.getByLabel("Search creators").fill(code);
    await admin.getByRole("button", { name: new RegExp(`^${code}`) }).filter({ visible: true }).first().click();
    return dialog(admin, `Creator ${code}`);
  };
  const bell = async (p: Page) => {
    await p.reload();
    await p.getByRole("button", { name: /^Notifications/ }).filter({ visible: true }).first().click();
    const menu = p.getByRole("dialog", { name: /Notifications/ });
    await expect(menu).toBeVisible();
    return menu;
  };
  const adminPost = async () => {
    const admin = await S.as("admin");
    await admin.goto(`/app/admin/announcements/${f.need("ann_id")}`);
    await expect(admin.getByText(`${tag} Shoot day update`).filter({ visible: true }).first()).toBeVisible();
    return admin;
  };
  const creatorPost = async (key: string) => {
    const p = await S.as(key);
    await p.goto(`/app/creator/announcements/${f.need("ann_id")}`);
    return p;
  };
  const reply = (p: Page, placeholder: string) => p.getByRole("textbox", { name: placeholder });

  // ---------------- setup: E2E-only cities ----------------
  await f.step("E0 give the test creators cities no real creator has", async () => {
    const admin = await S.as("admin");
    for (const [k, city] of [["a", lhr], ["b", lhr], ["k", khi]] as const) {
      const d = await openCreator(admin, f.need(`code_${k}`));
      await d.getByLabel("City", { exact: true }).fill(city);
      await button(d, "Save", true).filter({ visible: true }).first().click();
      await toast(admin, "Saved");
      await admin.keyboard.press("Escape");
    }
    f.set("cities", "1");
  }, { needs: ["code_a", "code_b", "code_k"] });

  // ---------------- E1 draft ----------------
  await f.step("E1 new announcement (text + link + image, All creators, city) → Save draft", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/announcements");
    await button(admin, "New announcement").click();
    const d = dialog(admin, "New announcement");
    await d.getByLabel("Text").fill(body);
    await d.getByLabel("Link (optional)").fill(LINK);
    await d.locator('input[type="file"]').setInputFiles({ name: "phone-photo.jpg", mimeType: "image/jpeg", buffer: await makeImage(admin) });
    await d.getByLabel("Audience").selectOption({ label: "All creators" });
    await d.getByLabel("Add a city").fill(lhr);
    await button(d, "Add", true).click();
    await button(d, "Save draft").click();
    await toast(admin, "Draft saved");
    const link = admin.getByRole("link").filter({ hasText: `${tag} Shoot day update` }).first();
    await expect(link).toBeVisible();
    const href = (await link.getAttribute("href")) ?? "";
    f.set("ann_id", href.split("/").pop()!);
    const card = admin.getByRole("article").filter({ hasText: `${tag} Shoot day update` }).first();
    await expect(card.getByText("Draft", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["cities"] });
  await f.step("E1 draft: Lahore creator sees nothing, no notification", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/announcements");
    await expect(p.getByRole("heading", { name: "Announcements" })).toBeVisible();
    await p.waitForTimeout(1500);
    await expect(p.getByText(`${tag} Shoot day update`)).toHaveCount(0);
    const menu = await bell(p);
    await expect(menu.getByText("New announcement from Mira")).toHaveCount(0);
    await p.keyboard.press("Escape");
  }, { needs: ["ann_id", "pw_a"] });

  // ---------------- E2 publish ----------------
  await f.step("E2 Publish → Lahore creator gets 'New announcement from Mira'", async () => {
    const admin = await adminPost();
    await button(admin, "Publish", true).click();
    await toast(admin, "Published");
    const p = await S.as("a");
    await p.goto("/app/creator");
    const menu = await bell(p);
    await expect(menu.getByText("New announcement from Mira").filter({ visible: true }).first()).toBeVisible();
    await p.keyboard.press("Escape");
  }, { needs: ["ann_id", "pw_a"] });
  await f.step("E2 Karachi creator gets nothing", async () => {
    const p = await S.as("k");
    await p.goto("/app/creator");
    const menu = await bell(p);
    await expect(menu.getByText("New announcement from Mira")).toHaveCount(0);
    await p.keyboard.press("Escape");
    await p.goto("/app/creator/announcements");
    await p.waitForTimeout(1500);
    await expect(p.getByText(`${tag} Shoot day update`)).toHaveCount(0);
  }, { needs: ["ann_id", "pw_k"] });
  await f.step("E2 Copy for WhatsApp → text, empty line, link", async () => {
    const admin = await adminPost();
    await button(admin, "Copy for WhatsApp").click();
    await toast(admin, "Copied for WhatsApp");
    const text = await admin.evaluate(() => navigator.clipboard.readText());
    expect(text.startsWith(body)).toBe(true);
    expect(text.trimEnd().endsWith(`\n\n${LINK}`)).toBe(true);
  }, { needs: ["ann_id"] });

  // ---------------- E3 Lahore creator ----------------
  await f.step("E3 creator: bell opens the post; home shows 'New announcement'", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator");
    await expect(p.getByRole("heading", { name: "New announcement" })).toBeVisible();
    const menu = await bell(p);
    await menu.getByText("New announcement from Mira").filter({ visible: true }).first().click();
    await expect(p).toHaveURL(new RegExp(`/app/creator/announcements/${f.need("ann_id")}`));
    await expect(p.getByText(`${tag} Shoot day update`).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["ann_id", "pw_a"] });
  await f.step("E3 image loads; the served file has no EXIF/location data", async () => {
    const p = await creatorPost("a");
    const img = p.getByRole("img", { name: "Announcement image" });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    const src = (await img.getAttribute("src")) ?? "";
    const bytes = Buffer.from(await (await p.request.get(src)).body());
    expect(bytes.length).toBeGreaterThan(100);
    expect(bytes.includes(Buffer.from("Exif\0\0")), "image still has an EXIF block").toBe(false);
    expect(bytes.includes(Buffer.from("GPS")), "image has GPS data").toBe(false);
  }, { needs: ["ann_id", "pw_a"] });
  await f.step("E3 reply 'call me 0300 1234567' → [hidden by Mira]", async () => {
    const p = await creatorPost("a");
    await reply(p, "Reply privately to Mira").fill(`${tag} reply A: call me 0300 1234567`);
    await button(p, "Send reply").click();
    await expect(p.getByText(/\[hidden by Mira\]/).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText("0300 1234567")).toHaveCount(0);
  }, { needs: ["ann_id", "pw_a"] });

  // ---------------- E4 Karachi by URL ----------------
  await f.step("E4 Karachi creator opens the post URL → no longer available", async () => {
    const p = await creatorPost("k");
    await expect(p.getByText("This announcement is no longer available.")).toBeVisible();
    await expect(p.getByText(`${tag} Shoot day update`)).toHaveCount(0);
  }, { needs: ["ann_id", "pw_k"] });

  // ---------------- E5 admin replies / seen ----------------
  await f.step("E5 Replies: Lahore creator with unread; show original; reply", async () => {
    const admin = await adminPost();
    const row = admin.getByRole("button").filter({ hasText: `${tag} reply A` }).first();
    await expect(row).toBeVisible();
    await expect(row.getByText("Unread")).toHaveCount(1);
    await row.click();
    await admin.getByText("Contact details were hidden · show original").filter({ visible: true }).first().click();
    await expect(admin.getByText(/0300 1234567/).filter({ visible: true }).first()).toBeVisible();
    await reply(admin, "Reply to this person only").fill(`${tag} admin reply to A`);
    await button(admin, "Send reply").click();
    await expect(admin.getByText(`${tag} admin reply to A`).filter({ visible: true }).first()).toBeVisible();
    // shown at once (optimistic): wait until it is saved before leaving the page
    await expect(admin.getByText("Sending…")).toHaveCount(0, { timeout: 60_000 });
    await admin.reload();
    await expect(admin.getByText(`${tag} admin reply to A`).filter({ visible: true }).first()).toBeVisible();
    f.set("admin_reply_a", "1");
  }, { needs: ["ann_id"] });
  await f.step("E5 Seen by: Lahore creator A with a time; B under Not seen yet", async () => {
    const admin = await adminPost();
    await admin.getByRole("tab", { name: "Seen by" }).click();
    const seen = admin.getByRole("listitem").filter({ hasText: `${tag} Creator Alpha` });
    await expect(seen.locator("time")).toBeVisible();
    await admin.getByRole("button", { name: "Not seen yet" }).click();
    await expect(admin.getByRole("listitem").filter({ hasText: `${tag} Creator Bravo` })).toBeVisible();
    await expect(admin.getByRole("listitem").filter({ hasText: `${tag} Creator Kilo` })).toHaveCount(0);
    const text = await admin.locator("main").innerText();
    expect(text).toMatch(/Seen 1 \/ 2/);
  }, { needs: ["ann_id"] });

  // ---------------- E6 second Lahore creator ----------------
  await f.step("E6 second Lahore creator: empty private thread, no counts, no other replies", async () => {
    const p = await creatorPost("b");
    await expect(p.getByText(`${tag} Shoot day update`).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText("No replies yet. Ask Mira anything about this post.")).toBeVisible();
    const text = await p.locator("main").innerText();
    expect(text).not.toContain("reply A");
    expect(text).not.toContain("admin reply to A");
    expect(text).not.toMatch(/Seen by|\d+ conversations|Seen \d+/);
  }, { needs: ["ann_id", "pw_b"] });

  // ---------------- E7 ----------------
  f.skip("E7 post to Everyone; reply to a brand and a creator → each sees only their own thread", REAL_USERS);
  await f.step("E7 (creators only) admin replies to B → A sees only A's thread, B only B's", async () => {
    const b = await creatorPost("b");
    await reply(b, "Reply privately to Mira").fill(`${tag} reply B`);
    await button(b, "Send reply").click();
    await expect(b.getByText(`${tag} reply B`).filter({ visible: true }).first()).toBeVisible();
    const admin = await adminPost();
    await admin.getByRole("button").filter({ hasText: `${tag} reply B` }).filter({ visible: true }).first().click();
    await reply(admin, "Reply to this person only").fill(`${tag} admin reply to B`);
    await button(admin, "Send reply").click();
    await expect(admin.getByText(`${tag} admin reply to B`).filter({ visible: true }).first()).toBeVisible();
    // shown at once (optimistic): wait until it is saved before leaving the page
    await expect(admin.getByText("Sending…")).toHaveCount(0, { timeout: 60_000 });
    await admin.reload();
    await expect(admin.getByText(`${tag} admin reply to B`).filter({ visible: true }).first()).toBeVisible();
    const a = await creatorPost("a");
    // A's own thread is checked only if E5 saved the admin's reply to A.
    if (f.state.admin_reply_a)
      await expect(a.getByText(`${tag} admin reply to A`).filter({ visible: true }).first()).toBeVisible();
    await expect(a.getByText(`${tag} Shoot day update`).filter({ visible: true }).first()).toBeVisible();
    await expect(a.getByText(/reply B|admin reply to B/)).toHaveCount(0);
    await b.reload();
    await expect(b.getByText(`${tag} admin reply to B`).filter({ visible: true }).first()).toBeVisible();
    await expect(b.getByText(/reply A|admin reply to A/)).toHaveCount(0);
  }, { needs: ["ann_id", "pw_a", "pw_b"] });

  // ---------------- E8 edit / notify again ----------------
  const notifCount = async (key: string, text: string) => {
    const p = await S.as(key);
    await p.goto("/app/creator");
    const menu = await bell(p);
    await p.waitForTimeout(800);
    const n = await menu.getByText(text).count();
    await p.keyboard.press("Escape");
    return n;
  };
  await f.step("E8 edit without 'Notify again' → no new notification", async () => {
    const before = await notifCount("b", "Updated announcement from Mira");
    const admin = await adminPost();
    await button(admin, "Edit", true).click();
    const d = dialog(admin, "Edit announcement");
    await d.getByLabel("Text").fill(`${body} (edit 1)`);
    await button(d, "Save changes").click();
    await toast(admin, "Saved");
    expect(await notifCount("b", "Updated announcement from Mira")).toBe(before);
    f.set("edit1", "1");
  }, { needs: ["ann_id", "pw_b"] });
  await f.step("E8 edit with 'Notify again' → 'Updated announcement from Mira'", async () => {
    const before = await notifCount("b", "Updated announcement from Mira");
    const admin = await S.as("admin");
    await admin.goto(`/app/admin/announcements/${f.need("ann_id")}`);
    await button(admin, "Edit", true).click();
    const d = dialog(admin, "Edit announcement");
    await d.getByLabel("Text").fill(`${body} (edit 2)`);
    await d.getByLabel(/Notify again/).check();
    await button(d, "Save changes").click();
    await toast(admin, "Saved");
    // an unread "New announcement" is merged into the update, so the count of "Updated" goes up by one
    await expect.poll(() => notifCount("b", "Updated announcement from Mira"), { timeout: 45_000 }).toBe(before + 1);
  }, { needs: ["ann_id", "pw_b", "edit1"] });

  // ---------------- E9 unpublish / hide after ----------------
  await f.step("E9 Unpublish → gone from feed, home card and post page", async () => {
    const admin = await S.as("admin");
    await admin.goto(`/app/admin/announcements/${f.need("ann_id")}`);
    await button(admin, "Unpublish", true).click();
    await button(dialog(admin, "Unpublish this announcement?"), "Unpublish", true).click();
    await toast(admin, "Unpublished");
    const p = await S.as("a");
    await p.goto("/app/creator/announcements");
    await p.waitForTimeout(1500);
    await expect(p.getByText(`${tag} Shoot day update`)).toHaveCount(0);
    await p.goto("/app/creator");
    await p.waitForTimeout(1500);
    await expect(p.getByText(`${tag} Shoot day update`)).toHaveCount(0);
    await p.goto(`/app/creator/announcements/${f.need("ann_id")}`);
    await expect(p.getByText("This announcement is no longer available.")).toBeVisible();
    f.set("unpublished", "1");
  }, { needs: ["ann_id", "pw_a"] });
  await f.step("E9 'Hide after' in the past is refused on publish", async () => {
    const admin = await S.as("admin");
    await admin.goto(`/app/admin/announcements/${f.need("ann_id")}`);
    await button(admin, "Edit", true).click();
    const d = dialog(admin, "Edit announcement");
    const past = new Date(Date.now() - 3_600_000);
    const local = new Date(past.getTime() - past.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    await d.getByLabel("Hide after (optional)").fill(local);
    await button(d, "Save + publish again").click();
    await expect(
      admin.getByText(/The expiry date has passed|Couldn't publish\. Check the expiry date\./).first(),
    ).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["ann_id", "unpublished"] });

  // ---------------- E10 suspended creator ----------------
  await f.step("E10 suspended Karachi creator is not in the audience of a Karachi post", async () => {
    const admin = await S.as("admin");
    const d = await openCreator(admin, f.need("code_k"));
    await d.getByRole("button", { name: new RegExp(`^Suspend ${f.need("code_k")}`) }).click();
    await button(dialog(admin, /^Suspend /), "Suspend", true).click();
    await toast(admin, "Login suspended");
    await admin.keyboard.press("Escape");
    try {
      await admin.goto("/app/admin/announcements");
      await button(admin, "New announcement").click();
      const n = dialog(admin, "New announcement");
      await n.getByLabel("Text").fill(`${tag} Karachi only post`);
      await n.getByLabel("Audience").selectOption({ label: "All creators" });
      await n.getByLabel("Add a city").fill(khi);
      await button(n, "Add", true).click();
      await button(n, "Publish", true).click();
      await toast(admin, "Published");
      await admin.getByRole("link").filter({ hasText: `${tag} Karachi only post` }).filter({ visible: true }).first().click();
      await expect(admin.locator("main")).toContainText(/Seen 0 \/ 0/);
    } finally {
      const d2 = await openCreator(admin, f.need("code_k"));
      await d2.getByRole("button", { name: new RegExp(`^Reactivate ${f.need("code_k")}`) }).click();
      await button(dialog(admin, /^Reactivate /), "Reactivate", true).click();
      await toast(admin, "Login reactivated");
      await admin.keyboard.press("Escape");
    }
    const k = await S.anon();
    await login(k, emailFor(info, "k"), f.need("pw_k"));
    await k.getByRole("button", { name: /^Notifications/ }).filter({ visible: true }).first().click();
    await expect(k.getByRole("dialog", { name: /Notifications/ }).getByText("New announcement from Mira")).toHaveCount(0);
  }, { needs: ["code_k", "pw_k"] });

  // ---------------- E11 mobile layout ----------------
  await f.step("E11 390px: reply composer stays at the bottom; long words wrap", async () => {
    if (info.project.name !== "mobile") throw new Skip("mobile only (390px)");
    const admin = await S.as("admin");
    await admin.goto("/app/admin/announcements");
    await button(admin, "New announcement").click();
    const n = dialog(admin, "New announcement");
    await n.getByLabel("Text").fill(`${tag} wrap ${"Supercalifragilistic".repeat(8)}`);
    await n.getByLabel("Audience").selectOption({ label: "All creators" });
    await n.getByLabel("Add a city").fill(lhr);
    await button(n, "Add", true).click();
    await button(n, "Publish", true).click();
    await toast(admin, "Published");
    const link = admin.getByRole("link").filter({ hasText: `${tag} wrap` }).first();
    const id = ((await link.getAttribute("href")) ?? "").split("/").pop()!;
    f.set("wrap_id", id);
    const p = await S.as("a");
    await p.goto(`/app/creator/announcements/${id}`);
    const box = reply(p, "Reply privately to Mira");
    await expect(box).toBeVisible();
    const vp = p.viewportSize()!;
    const bb = (await box.boundingBox())!;
    expect(bb.y + bb.height).toBeGreaterThan(vp.height * 0.7);
    expect(bb.y + bb.height).toBeLessThanOrEqual(vp.height);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(1);
  }, { needs: ["pw_a", "cities"] });

  // ---------------- E12 rate limit ----------------
  await f.step("E12 21 replies in a minute → too fast", async () => {
    const admin = await S.as("admin");
    let id = s.wrap_id;
    if (!id) {
      await admin.goto("/app/admin/announcements");
      await button(admin, "New announcement").click();
      const n = dialog(admin, "New announcement");
      await n.getByLabel("Text").fill(`${tag} rate limit post`);
      await n.getByLabel("Audience").selectOption({ label: "All creators" });
      await n.getByLabel("Add a city").fill(lhr);
      await button(n, "Add", true).click();
      await button(n, "Publish", true).click();
      await toast(admin, "Published");
      const link = admin.getByRole("link").filter({ hasText: `${tag} rate limit post` }).first();
      id = ((await link.getAttribute("href")) ?? "").split("/").pop()!;
      f.set("wrap_id", id);
    }
    const p = await S.as("b");
    await p.goto(`/app/creator/announcements/${id}`);
    const alert = p.getByText("You're sending too fast, wait a minute.");
    let limited = false;
    for (let i = 1; i <= 25 && !limited; i++) {
      const t = `E2E r${RUN} ${i}`;
      await reply(p, "Reply privately to Mira").fill(t);
      await button(p, "Send reply").click();
      await expect(p.getByText(t, { exact: true }).or(alert).filter({ visible: true }).first()).toBeVisible();
      limited = await alert.isVisible();
    }
    await expect(alert).toBeVisible();
  }, { needs: ["pw_b", "cities"] });

  // ---------------- cleanup of E2E posts (own rows only) ----------------
  await f.step("E unpublish this run's remaining test posts", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/announcements");
    await admin.getByLabel("Show").selectOption({ label: "Published" });
    for (let i = 0; i < 5; i++) {
      const card = admin.getByRole("article").filter({ hasText: tag }).first();
      if (!(await card.count())) break;
      await card.getByRole("button", { name: "Unpublish", exact: true }).click();
      await button(dialog(admin, "Unpublish this announcement?"), "Unpublish", true).click();
      await toast(admin, "Unpublished");
      await admin.waitForTimeout(800);
    }
    await expect(admin.getByRole("article").filter({ hasText: tag })).toHaveCount(0);
  }, { needs: ["tag"] });

  await S.close();
  f.done();
});
