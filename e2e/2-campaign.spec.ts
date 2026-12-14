/**
 * Flows A6–A13 and B6–B12: shortlist → approve/pass → invite → accept/decline → contract →
 * drafts → feedback → brand review → live → payout, report, invoice, payments, service won.
 * Uses the brand, project and creators made by 1-journey.spec.ts (same run + viewport).
 * Privacy checks are real UI/network assertions on the brand and creator pages.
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
  findRow,
  rowOf,
  Sessions,
  toast,
  today,
} from "./support/flow";
import { bigJpeg, fakeMp4, makeImage, pdfWithMetadata } from "./support/files";

const DRIVE_FILE = (id: string) => `https://drive.google.com/file/d/${id}/view?usp=sharing`;
const DRIVE_FOLDER = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz012345";

test("A6–A13 + B6–B12: campaign, drafts, money", async ({ browser }, info) => {
  const f = new Flow("A", info);
  const S = new Sessions(browser, info, f);
  const s = f.state;
  const tag = s.tag ?? "";
  const code = (k: string) => f.need(`code_${k}`);
  /** 390px: the approvals page shows one card at a time (swipe); bring creator k's card on screen. */
  const showCard = async (brand: Page, k: string) => {
    if (info.project.name !== "mobile") return;
    const art = brand.getByRole("article", { name: `Creator ${code(k)}` });
    const prev = brand.getByRole("button", { name: "Previous creator" });
    const next = brand.getByRole("button", { name: "Next creator" });
    for (let i = 0; i < 6 && !(await art.isVisible()); i++) {
      if ((await prev.count()) && (await prev.isEnabled())) await prev.click();
      else break;
    }
    for (let i = 0; i < 6 && !(await art.isVisible()); i++) {
      if (!(await next.count()) || !(await next.isEnabled())) break;
      await next.click();
      await brand.waitForTimeout(300);
    }
    await expect(art).toBeVisible();
  };
  /** What a brand must never see: creator names, name parts, handles, emails. */
  const creatorSecrets = () =>
    ["a", "b", "c"].flatMap((k) => [s[`name_${k}`], s[`handle_${k}`], emailFor(info, k)]).filter(Boolean) as string[];

  // Every Supabase JSON the brand page receives, for the network privacy check (D5).
  let brandBodies: { url: string; body: string }[] = [];
  const brandPage = async () => {
    const p = await S.as("brand");
    if (!(p as Page & { _watched?: boolean })._watched) {
      brandBodies = captureResponses(p);
      (p as Page & { _watched?: boolean })._watched = true;
    }
    return p;
  };

  async function projectTab(admin: Page, tab: string) {
    await admin.goto(f.need("project_url"));
    await admin.getByRole("tab", { name: tab, exact: true }).click();
  }
  async function ccDrawer(admin: Page, k: string) {
    await projectTab(admin, "Creators");
    await admin.getByRole("button", { name: new RegExp(`^${code(k)}`) }).filter({ visible: true }).first().click();
    const d = dialog(admin, code(k));
    await expect(d).toBeVisible();
    return d;
  }
  async function deliverableDrawer(admin: Page) {
    await projectTab(admin, "Deliverables");
    await admin.getByRole("button", { name: new RegExp(`${code("a")}.*Reel`, "i") }).filter({ visible: true }).first().click();
    const d = dialog(admin, new RegExp(`${code("a")}.*Reel`, "i"));
    await expect(d).toBeVisible();
    return d;
  }

  // ---------------- A6 / B6 ----------------
  const ccExists = async (admin: Page, k: string) =>
    (await admin.getByRole("button", { name: new RegExp(`^${code(k)} `) }).count()) > 0;
  await f.step("A6 pick A, B, C (one search each) → Add 3 adds all three", async () => {
    const admin = await S.as("admin");
    await projectTab(admin, "Creators");
    await expect(button(admin, "Add creators")).toBeVisible();
    await admin.waitForTimeout(1500);
    const missing = [];
    for (const k of ["a", "b", "c"]) if (!(await ccExists(admin, k))) missing.push(k);
    if (missing.length < 3) throw new Error(`dev resume: ${3 - missing.length} already on the project`);
    await button(admin, "Add creators").click();
    const d = dialog(admin, "Add creators");
    for (const k of missing) {
      await d.getByLabel("Search creators").fill(code(k));
      await d.getByRole("checkbox", { name: new RegExp(`^${code(k)} ·`) }).check();
    }
    await expect(button(d, /^Add 3$/)).toBeVisible();
    await button(d, /^Add 3$/).click();
    const t = admin.getByText(/\d added as suggested/).first();
    await expect(t).toBeVisible();
    expect(await t.innerText(), "the button said Add 3").toBe("3 added as suggested");
  }, {
    needs: ["project_url", "code_a", "code_b", "code_c"],
    cause:
      "App bug (AddCreatorsDialog): submit adds only `loaded.filter(c => picked.includes(c.id))`, i.e. picks that are still in the current search results. Creators ticked under an earlier search are silently dropped while the button still counts them (\"Add 3\" → \"1 added as suggested\").",
  });
  await f.step("A6 add any missing creator one by one → all 3 Suggested", async () => {
    const admin = await S.as("admin");
    for (const k of ["a", "b", "c"]) {
      await projectTab(admin, "Creators");
      await expect(button(admin, "Add creators")).toBeVisible();
      await admin.waitForTimeout(500);
      if (await ccExists(admin, k)) continue;
      await button(admin, "Add creators").click();
      const d = dialog(admin, "Add creators");
      await d.getByLabel("Search creators").fill(code(k));
      await d.getByRole("checkbox", { name: new RegExp(`^${code(k)} ·`) }).check();
      await button(d, /^Add 1$/).click();
      await toast(admin, "1 added as suggested");
    }
    for (const k of ["a", "b", "c"]) await expect(admin.getByRole("button", { name: new RegExp(`^${code(k)} `) })).toBeVisible();
    await expect(admin.getByText("Suggested").filter({ visible: true }).first()).toBeVisible();
    f.set("cc_added", "1");
  }, { needs: ["project_url", "code_a", "code_b", "code_c"] });

  for (const k of ["a", "b", "c"]) {
    await f.step(`A6 terms for ${k.toUpperCase()}: fee 50,000, post by, 1 reel, brief`, async () => {
      const admin = await S.as("admin");
      const d = await ccDrawer(admin, k);
      await d.getByLabel("Creator fee (PKR)").fill("50000");
      await d.getByLabel("Post by").fill(addDays(14));
      await d.getByLabel("Deliverables").fill("1 reel");
      await d.getByLabel("Brief for this creator").fill("E2E brief: show the fabric in daylight.");
      await button(d, "Save", true).click();
      await toast(admin, "Saved");
      if (k === "a") await expect(d.getByLabel("Promo code")).not.toHaveValue("");
      await admin.keyboard.press("Escape");
    }, { needs: ["cc_added"] });
  }
  await f.step("A6 sample image for A (watermarked)", async () => {
    const admin = await S.as("admin");
    const d = await ccDrawer(admin, "a");
    const img = await makeImage(admin);
    await d.locator('input[type="file"]').setInputFiles({ name: `${s.name_a}-sample.jpg`, mimeType: "image/jpeg", buffer: img });
    await toast(admin, "Sample added");
    await expect(d.getByRole("img", { name: /Sample 1/ }).filter({ visible: true }).first()).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["cc_added"] });
  await f.step("A6 share shortlist → 3 shared with the brand", async () => {
    const admin = await S.as("admin");
    await projectTab(admin, "Creators");
    await button(admin, "Share shortlist").click();
    const d = dialog(admin, "Share shortlist with brand");
    await button(d, /^Share 3$/).click();
    await toast(admin, "3 shared with the brand");
    await expect(admin.getByText("Shortlisted").filter({ visible: true }).first()).toBeVisible();
    f.set("shared", "1");
  }, { needs: ["cc_added"] });

  f.flow = "B";
  await f.step("B6 brand bell: 3 creators need your approval; Approvals badge", async () => {
    const brand = await brandPage();
    await brand.goto("/app/brand");
    await brand.getByRole("button", { name: "Notifications" }).filter({ visible: true }).first().click();
    await expect(brand.getByText("3 creators need your approval").filter({ visible: true }).first()).toBeVisible();
    await brand.keyboard.press("Escape");
    await expect(brand.getByRole("link", { name: /Approvals/ }).filter({ hasText: "3" }).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["shared", "pw_brand"] });
  await f.step("B6 shortlist cards show codes only (no name/handle/contact)", async () => {
    const brand = await brandPage();
    await brand.goto(`/app/brand/approvals?project=${f.need("project_id")}`);
    await showCard(brand, "a");
    await expect(brand.getByRole("article", { name: `Creator ${code("a")}` })).toBeVisible();
    if (info.project.name === "desktop") {
      for (const k of ["b", "c"]) await expect(brand.getByText(`Creator ${code(k)}`).filter({ visible: true }).first()).toBeVisible();
    }
    await expect(brand.getByText(/25k–40k/).filter({ visible: true }).first()).toBeVisible();
    await expectNoLeak(brand, [...creatorSecrets(), "03001234567", "@e2e_"], "brand approvals");
  }, { needs: ["shared", "pw_brand"] });
  await f.step("B6 sample image URL is a signed storage path without names", async () => {
    const brand = await brandPage();
    const src = await brand.getByRole("img", { name: new RegExp(`Sample 1 by creator ${code("a")}`) }).first().getAttribute("src");
    expect(src).toMatch(/supabase\.co\/storage\/v1\/object\/sign\//);
    for (const secret of creatorSecrets()) expect(src!.toLowerCase()).not.toContain(secret.toLowerCase());
    expect(src!.toLowerCase()).not.toContain("sample.jpg");
  }, { needs: ["shared", "pw_brand"] });

  // ---------------- B7 ----------------
  const decide = async (brand: Page, verb: "Approve" | "Pass on" | "Undo choice for", k: string) => {
    await showCard(brand, k);
    await brand.getByRole("button", { name: new RegExp(`^${verb} .*${code(k)}`) }).filter({ visible: true }).first().click();
  };
  await f.step("B7 approve A and B, pass C, undo, pass again", async () => {
    const brand = await brandPage();
    await brand.goto(`/app/brand/approvals?project=${f.need("project_id")}`);
    if (info.project.name === "mobile") {
      await expect(brand.getByRole("heading", { name: /3 creators need your yes/ })).toBeVisible();
      for (const chip of ["To decide", "Approved", "All"]) await expect(brand.getByRole("button", { name: new RegExp(chip) }).filter({ visible: true }).first()).toBeVisible();
    }
    const card = (k: string) => brand.getByRole("article", { name: `Creator ${code(k)}` });
    const undone = async (k: string) => (await card(k).getByRole("button", { name: /^Undo choice/ }).count()) === 0;
    // 390px: show all cards (a decided card leaves "To decide"), then page through them
    if (info.project.name === "mobile") await brand.getByRole("button", { name: /^All/ }).filter({ visible: true }).first().click();
    for (const k of ["a", "b", "c"]) {
      await showCard(brand, k);
      await expect(card(k)).toBeVisible();
    }
    const status = async (k: string) => {
      await showCard(brand, k);
      return card(k).getByRole("status");
    };
    await showCard(brand, "a");
    if (await undone("a")) await decide(brand, "Approve", "a");
    await expect(await status("a")).toHaveText(/Approved/);
    await showCard(brand, "b");
    if (await undone("b")) await decide(brand, "Approve", "b");
    await expect(await status("b")).toHaveText(/Approved/);
    await showCard(brand, "c");
    if (!(await undone("c"))) await decide(brand, "Undo choice for", "c");
    await decide(brand, "Pass on", "c");
    await expect(await status("c")).toHaveText(/Passed/);
    await decide(brand, "Undo choice for", "c");
    await showCard(brand, "c");
    await expect(card("c").getByRole("button", { name: /^Pass on/ })).toBeVisible();
    await decide(brand, "Pass on", "c");
    await expect(await status("c")).toHaveText(/Passed/);
    f.set("decided", "1");
  }, { needs: ["shared", "pw_brand"] });
  await f.step("B7 network: shortlist responses carry no creator identity", async () => {
    const bad = /"(full_name|legal_name|user_id|creator_id|instagram_handle|tiktok_handle|phone|email)"\s*:/;
    const hits = brandBodies
      .filter((b) => /rpc\/brand_|rest\/v1\/(campaign|creator)/.test(b.url))
      .filter((b) => bad.test(b.body) || creatorSecrets().some((x) => b.body.toLowerCase().includes(x.toLowerCase())))
      .map((b) => `${new URL(b.url).pathname} → ${(b.body.match(bad) ?? [""])[0]}`);
    expect(brandBodies.length, "no brand responses were captured").toBeGreaterThan(0);
    expect(hits, "brand received creator identity fields").toEqual([]);
  }, { needs: ["decided"] });
  await f.step("B7 admin: statuses Brand approved / passed; Money card", async () => {
    const admin = await S.as("admin");
    await projectTab(admin, "Creators");
    await expect(admin.getByText("Brand approved").filter({ visible: true }).first()).toBeVisible();
    await expect(admin.getByText("Brand passed").filter({ visible: true }).first()).toBeVisible();
    for (const t of ["Creator fees", /Agency fee/, "Brand pays"]) await expect(admin.getByText(t).filter({ visible: true }).first()).toBeVisible();
    await expect(admin.getByText("PKR 1,00,000").filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["decided"] });

  f.flow = "A";
  await f.step("A6 admin: Invite approved (2) → 2 invited", async () => {
    const admin = await S.as("admin");
    await projectTab(admin, "Creators");
    await button(admin, /^Invite approved \(2\)$/).click();
    await toast(admin, "2 invited");
    await expect(admin.getByText("Invited").filter({ visible: true }).first()).toBeVisible();
    f.set("invited", "1");
  }, { needs: ["decided"] });

  // ---------------- A7 ----------------
  await f.step("A7 creator A home: New invites with fee and deliverables", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator");
    // The heading: the empty task card also says "New invites show below."
    await expect(p.getByRole("heading", { name: "New invites" })).toBeVisible();
    await expect(p.getByText(/PKR 50,000/).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText(/1 reel/).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText(f.need("project_title")).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["invited", "pw_a"] });
  await f.step("A7 creator bell: New campaign invite", async () => {
    const p = await S.as("a");
    await p.getByRole("button", { name: "Notifications" }).filter({ visible: true }).first().click();
    await expect(p.getByText(/New campaign invite/).filter({ visible: true }).first()).toBeVisible();
    await p.keyboard.press("Escape");
  }, { needs: ["invited", "pw_a"] });
  await f.step("A7 creator B declines (confirm dialog)", async () => {
    const p = await S.as("b");
    await p.goto("/app/creator/invites");
    await button(p, "Decline", true).filter({ visible: true }).first().click();
    const d = dialog(p, "Decline this invite?");
    await button(d, "Decline", true).click();
    await toast(p, "Declined");
    f.set("b_declined", "1");
  }, { needs: ["invited", "pw_b"] });
  await f.step("A7 creator A accepts → moves to Your campaigns (Accepted)", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/invites");
    await button(p, "Accept", true).filter({ visible: true }).first().click();
    const t = p.getByText("Accepted. Mira will send the agreement.").first();
    const seen = await t.waitFor({ timeout: 8000 }).then(() => true, () => false);
    f.set("accept_toast", seen ? "yes" : "no");
    await expect(p.getByRole("region", { name: "Your campaigns" }).getByText("Accepted")).toBeVisible();
    f.set("a_accepted", "1");
  }, { needs: ["invited", "pw_a"] });
  await f.step("A7 accept shows 'Accepted. Mira will send the agreement.'", async () => {
    expect(f.state.accept_toast, "no confirmation toast after Accept").toBe("yes");
  }, {
    needs: ["a_accepted"],
    cause:
      "Likely app bug: the accepted invite leaves the list optimistically, the card unmounts, and TanStack Query does not run onSuccess passed to mutate() after unmount, so the toast never shows. Move the toast into useMutation's onSuccess.",
  });
  await f.step("A7 creator sees no Mira fee, budget or brand staff", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/invites");
    const text = (await p.locator("main").innerText()).toLowerCase();
    for (const bad of ["agency fee", "mira fee", "brand pays", "1,50,000", `${tag} owner`.toLowerCase(), "creator bravo", "creator charlie"]) {
      expect(text, `creator invites page shows "${bad}"`).not.toContain(bad);
    }
  }, { needs: ["a_accepted"] });
  await f.step("A7 brand sees Confirmed / Not available; admin gets answers", async () => {
    const brand = await brandPage();
    await brand.goto(`/app/brand/approvals?project=${f.need("project_id")}`);
    const all = brand.getByRole("button", { name: /^All/ });
    if (await all.count()) await all.filter({ visible: true }).first().click();
    await showCard(brand, "a");
    await expect(brand.getByRole("article", { name: `Creator ${code("a")}` }).getByText("Confirmed")).toBeVisible();
    await showCard(brand, "b");
    await expect(brand.getByRole("article", { name: `Creator ${code("b")}` }).getByText("Not available")).toBeVisible();
    const admin = await S.as("admin");
    await admin.goto("/app/admin");
    await admin.getByRole("button", { name: "Notifications" }).filter({ visible: true }).first().click();
    await expect(admin.getByText(`${code("a")} accepted the invite`).filter({ visible: true }).first()).toBeVisible();
    await expect(admin.getByText(`${code("b")} declined the invite`).filter({ visible: true }).first()).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["a_accepted", "b_declined"] });

  // ---------------- A8 ----------------
  await f.step("A8 contract: future date refused", async () => {
    const admin = await S.as("admin");
    const d = await ccDrawer(admin, "a");
    await d.getByLabel("Agreement signed on").fill(addDays(3));
    await button(d, "Mark contracted").click();
    await expect(d.getByRole("alert").filter({ visible: true }).first()).toBeVisible();
    await expect(button(d, "Mark contracted")).toBeVisible();
    await admin.keyboard.press("Escape");
  }, { needs: ["a_accepted"] });
  await f.step("A8 contract today → 1 deliverable created", async () => {
    const admin = await S.as("admin");
    const d = await ccDrawer(admin, "a");
    await d.getByLabel("Agreement signed on").fill(today());
    await button(d, "Mark contracted").click();
    await toast(admin, "Contracted · 1 deliverables created");
    await admin.keyboard.press("Escape");
    await projectTab(admin, "Deliverables");
    await expect(admin.getByText(new RegExp(`${code("a")} · Reel`)).filter({ visible: true }).first()).toBeVisible();
    f.set("contracted", "1");
  }, { needs: ["a_accepted"] });
  await f.step("A8 creator task: post date, fee, promo code, checklist, brief", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/tasks");
    await expect(p.getByText(/Active/).filter({ visible: true }).first()).toBeVisible();
    await p.getByRole("link", { name: new RegExp(f.need("project_title")) }).filter({ visible: true }).first().click();
    await expect(p).toHaveURL(/\/app\/creator\/tasks\/[0-9a-f-]{36}/);
    f.set("task_url", new URL(p.url()).pathname);
    for (const t of ["Post date", "Your fee", "Promo code", "Brief"]) await expect(p.getByText(t, { exact: true }).filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByRole("button", { name: "Copy Promo code" })).toBeVisible();
    await expect(p.getByText(new RegExp(`${code("a")} · Reel`)).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["contracted", "pw_a"] });
  await f.step("A8 admin → Drafting; brand sees Making content", async () => {
    const admin = await S.as("admin");
    const d = await ccDrawer(admin, "a");
    await button(d, "Drafting", true).click();
    await toast(admin, "Moved to Drafting");
    await admin.keyboard.press("Escape");
    const brand = await brandPage();
    await brand.goto(`/app/brand/approvals?project=${f.need("project_id")}`);
    const all = brand.getByRole("button", { name: /^All/ });
    if (await all.count()) await all.filter({ visible: true }).first().click();
    await showCard(brand, "a");
    await expect(brand.getByRole("article", { name: `Creator ${code("a")}` }).getByText("Making content")).toBeVisible();
  }, { needs: ["contracted"] });

  // ---------------- A9 ----------------
  const openUpload = async (p: Page, name: RegExp) => {
    await p.goto(f.need("task_url"));
    await p.getByRole("button", { name }).filter({ visible: true }).first().click();
    return dialog(p, /^Upload draft/);
  };
  await f.step("A9 Drive folder link refused", async () => {
    const p = await S.as("a");
    const d = await openUpload(p, /Upload draft/);
    await d.getByRole("button", { name: "Video (Drive link)" }).click();
    await d.getByLabel("Google Drive link").fill(DRIVE_FOLDER);
    await button(d, "Send draft").click();
    await expect(d.getByText("Use the link of one file, not a folder.")).toBeVisible();
  }, { needs: ["task_url"] });
  // Flow D3 (creator bad input) needs this open upload dialog, so it runs here.
  f.flow = "D";
  await f.step("D3 creator: Dropbox link → Paste a Google Drive link", async () => {
    const p = await S.as("a");
    const d = dialog(p, /^Upload draft/);
    await d.getByLabel("Google Drive link").fill("https://www.dropbox.com/s/abc123/clip.mp4?dl=0");
    await button(d, "Send draft").click();
    await expect(d.getByText("Paste a Google Drive link (https://drive.google.com/…).")).toBeVisible();
  }, { needs: ["task_url"] });
  await f.step("D3 creator: 12 MB JPG → over 10 MB", async () => {
    const p = await S.as("a");
    const d = dialog(p, /^Upload draft/);
    await d.getByRole("button", { name: "Image or PDF" }).click();
    await d.locator('input[type="file"]').setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: bigJpeg(12) });
    await button(d, "Send draft").click();
    await expect(p.getByText("That file is over 10 MB. Videos go through Google Drive.").filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["task_url"] });
  await f.step("D3 creator: MP4 renamed to .png → refused", async () => {
    const p = await S.as("a");
    const d = dialog(p, /^Upload draft/);
    await d.locator('input[type="file"]').setInputFiles({ name: "clip.png", mimeType: "image/png", buffer: fakeMp4() });
    await button(d, "Send draft").click();
    await expect(p.getByText("Use a JPG, PNG, WebP image or a PDF.").filter({ visible: true }).first()).toBeVisible();
    await d.getByRole("button", { name: "Video (Drive link)" }).click();
  }, {
    needs: ["task_url"],
    cause: "If this fails with 'Draft sent to Mira', the upload checks only the file name/MIME the browser reports, not the file's real content.",
  });
  f.flow = "A";
  await f.step("A9 Drive file link → Draft sent to Mira, With Mira", async () => {
    const p = await S.as("a");
    const d = dialog(p, /^Upload draft/);
    await d.getByLabel("Google Drive link").fill(DRIVE_FILE("1E2EdraftV1aaaaaaaaaaaaaaaaaaaaaa"));
    await d.getByLabel("Note for Mira (optional)").fill("E2E draft 1");
    await button(d, "Send draft").click();
    await toast(p, "Draft sent to Mira");
    await expect(p.getByText("With Mira").filter({ visible: true }).first()).toBeVisible();
    f.set("draft1", "1");
  }, { needs: ["task_url"] });
  await f.step("A9 image draft (JPG) → Your versions · 2", async () => {
    const p = await S.as("a");
    const d = await openUpload(p, /Upload (new version|draft)/);
    await d.getByRole("button", { name: "Image or PDF" }).click();
    await d.locator('input[type="file"]').setInputFiles({ name: `${s.name_a} draft.jpg`, mimeType: "image/jpeg", buffer: await makeImage(p) });
    await button(d, "Send draft").click();
    await toast(p, "Draft sent to Mira");
    await expect(p.getByText(/Your versions · 2/)).toBeVisible();
  }, { needs: ["draft1"] });
  await f.step("A9 admin: bell Draft submitted, CC status Draft submitted", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin");
    await admin.getByRole("button", { name: "Notifications" }).filter({ visible: true }).first().click();
    await expect(admin.getByText(new RegExp(`Draft submitted: ${code("a")} · Reel`)).filter({ visible: true }).first()).toBeVisible();
    await admin.keyboard.press("Escape");
    await projectTab(admin, "Creators");
    await expect(admin.getByText("Draft submitted").filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["draft1"] });

  // ---------------- A10 ----------------
  await f.step("A10 admin feedback for the creator + Changes requested", async () => {
    const admin = await S.as("admin");
    const d = await deliverableDrawer(admin);
    await d.getByRole("tab", { name: "Feedback" }).click();
    await d.getByLabel("Feedback for the creator").fill("Show the fabric close up.");
    await button(d, "Save", true).filter({ visible: true }).first().click();
    await toast(admin, /Saved/);
    await d.getByLabel("Status").selectOption({ label: "Changes requested" });
    await toast(admin, "Status updated");
    await admin.keyboard.press("Escape");
    const c = await ccDrawer(admin, "a");
    await button(c, "Changes requested", true).click();
    await toast(admin, "Moved to Changes requested");
    await admin.keyboard.press("Escape");
    f.set("changes", "1");
  }, { needs: ["draft1"] });
  await f.step("A10 creator: Changes needed + Feedback from Mira, upload v3", async () => {
    const p = await S.as("a");
    await p.goto(f.need("task_url"));
    await expect(p.getByText("Changes needed").filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText("Feedback from Mira")).toBeVisible();
    await expect(p.getByText("Show the fabric close up.")).toBeVisible();
    const d = await openUpload(p, /Upload new version/);
    await d.getByRole("button", { name: "Video (Drive link)" }).click();
    await d.getByLabel("Google Drive link").fill(DRIVE_FILE("1E2EdraftV3bbbbbbbbbbbbbbbbbbbbbb"));
    await button(d, "Send draft").click();
    await toast(p, "Draft sent to Mira");
    await expect(p.getByText("With Mira").filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["changes"] });

  // ---------------- A11 / B8 ----------------
  const sendPreview = async (version: string) => {
    const admin = await S.as("admin");
    const d = await deliverableDrawer(admin);
    await d.getByRole("tab", { name: "Files" }).click();
    await d.getByLabel("File source").selectOption({ index: 0 }).catch(() => undefined);
    await d.getByRole("button", { name: "Google Drive link" }).click().catch(() => undefined);
    await d.getByLabel(/Google Drive link/).last().fill(DRIVE_FILE(`1E2EmiraPreview${version}cccccccccccccccc`));
    await d.getByLabel("Kind").selectOption({ label: "Watermarked preview" });
    await d.getByLabel("Version").fill(version);
    await button(d, "Add file").click();
    await toast(admin, "File added");
    await d.getByRole("checkbox", { name: "This video link is from Mira's own Drive (D-14)" }).check();
    await button(d, "Send to brand").click();
    await toast(admin, "Sent to brand");
    await admin.keyboard.press("Escape");
  };
  await f.step("A11 admin adds Mira Drive preview and sends to brand", () => sendPreview("3"), { needs: ["changes"] });
  f.flow = "B";
  await f.step("B8 brand Drafts: Preview v3 label, no original file name", async () => {
    const brand = await brandPage();
    await brand.goto("/app/brand/approvals");
    await brand.getByRole("tab", { name: /Drafts/ }).click();
    await expect(brand.getByText(/Preview v3/).filter({ visible: true }).first()).toBeVisible();
    await expectNoLeak(brand, [...creatorSecrets(), "draft.jpg", "sample.jpg"], "brand drafts");
  }, { needs: ["changes", "pw_brand"] });
  await f.step("B8 request changes: empty refused, text → Sent to the Mira team", async () => {
    const brand = await brandPage();
    await button(brand, "Request changes").filter({ visible: true }).first().click();
    await button(brand, "Send to Mira").filter({ visible: true }).first().click();
    await expect(brand.getByRole("alert").filter({ visible: true }).first()).toBeVisible();
    await brand.getByLabel("What should change?").fill("Brighter light please");
    await button(brand, "Send to Mira").filter({ visible: true }).first().click();
    const seen = await brand.getByText("Sent to the Mira team").first().waitFor({ timeout: 8000 }).then(() => true, () => false);
    f.set("changes_toast", seen ? "yes" : "no");
    await expect(brand.getByText("No drafts waiting. Mira sends them here when they are ready.")).toBeVisible();
    f.set("brand_changes", "1");
  }, { needs: ["changes", "pw_brand"] });
  await f.step("B8 request changes shows 'Sent to the Mira team'", async () => {
    expect(f.state.changes_toast, "no confirmation toast after Send to Mira").toBe("yes");
  }, {
    needs: ["brand_changes"],
    cause:
      "Likely app bug (same as A7 Accept): the draft card leaves the list optimistically and unmounts, so the onSuccess passed to mutate() (the toast) never runs.",
  });
  await f.step("B8 admin: brand feedback shown; creator not told yet", async () => {
    const admin = await S.as("admin");
    const d = await deliverableDrawer(admin);
    await expect(d.getByText("Brand feedback")).toBeVisible();
    await expect(d.getByText("Brighter light please")).toBeVisible();
    await admin.keyboard.press("Escape");
    const p = await S.as("a");
    await p.goto(f.need("task_url"));
    await expect(p.getByText("With Mira").filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByText("Brighter light please")).toHaveCount(0);
  }, { needs: ["brand_changes"] });
  await f.step("B8 admin sends v4; brand approves", async () => {
    await sendPreview("4");
    const brand = await brandPage();
    await brand.goto("/app/brand/approvals");
    await brand.getByRole("tab", { name: /Drafts/ }).click();
    await button(brand, "Approve", true).filter({ visible: true }).first().click();
    await toast(brand, "Approved");
    await brand.getByRole("tab", { name: /Approved/ }).click();
    await expect(brand.getByText(/Preview v4/).filter({ visible: true }).first()).toBeVisible();
    f.set("brand_approved", "1");
  }, { needs: ["brand_changes"] });
  await f.step("B8 Approved tab shows 'Your feedback'", async () => {
    const brand = await brandPage();
    await brand.goto("/app/brand/approvals?tab=approved");
    await expect(brand.getByText(/Preview v4/).filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText("Your feedback").filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText("Brighter light please").filter({ visible: true }).first()).toBeVisible();
  }, {
    needs: ["brand_approved"],
    cause:
      "The Approved card shows no 'Your feedback' block: the brand's earlier feedback is either cleared when Mira sends a new version or not rendered on approved items (flows.md B8 expects it). The card also shows the raw status 'Approved brand'.",
  });
  f.flow = "A";
  await f.step("A11 creator: Approved · post it + Add post link", async () => {
    const p = await S.as("a");
    await p.goto(f.need("task_url"));
    await expect(p.getByText("Approved · post it").filter({ visible: true }).first()).toBeVisible();
    await expect(p.getByLabel("Add post link")).toBeVisible();
  }, { needs: ["brand_approved"] });

  // ---------------- A12 ----------------
  await f.step("A12 non-social link refused", async () => {
    const p = await S.as("a");
    await p.goto(f.need("task_url"));
    await p.getByLabel("Add post link").fill("https://example.com/x");
    await button(p, "Save post link").click();
    await expect(p.getByText("Paste the https link of your live Instagram, TikTok, YouTube or Facebook post.")).toBeVisible();
  }, { needs: ["brand_approved"] });
  await f.step("A12 Instagram reel link → Live, task moves to Done", async () => {
    const p = await S.as("a");
    await p.goto(f.need("task_url"));
    await p.getByLabel("Add post link").fill("https://www.instagram.com/reel/E2Etest123/");
    await button(p, "Save post link").click();
    await toast(p, "Post link saved");
    await expect(p.getByText("Your live post")).toBeVisible();
    await expect(p.getByText("Live").filter({ visible: true }).first()).toBeVisible();
    f.set("live", "1");
  }, { needs: ["brand_approved"] });
  await f.step("A12 task moves to Done", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/tasks");
    await expect(p.getByRole("heading", { name: /^Done/ })).toBeVisible();
    // The Active section is left out when empty; it must not list this campaign.
    await expect(p.getByRole("heading", { name: /^Active · [1-9]/ })).toHaveCount(0);
    await expect(p.getByText(/^Posted$/).filter({ visible: true }).first()).toBeVisible();
  }, {
    needs: ["live"],
    cause:
      "The deliverable is live (\"1 of 1 live\") but the campaign creator stays \"Draft submitted\": brand approval of the deliverable does not move the cc row to draft_approved, and creator_add_post_link only allows draft_approved → posted. So the task stays under Active.",
  });
  await f.step("A12 admin payouts: To pay shows A · PKR 50,000 once", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=payouts");
    const rows = rowOf(admin, code("a"));
    await expect(rows.filter({ visible: true }).first()).toBeVisible();
    expect(await rows.count(), "payout rows for the creator").toBe(1);
    await expect(admin.getByText(/PKR 50,000/).filter({ visible: true }).first()).toBeVisible();
  }, { needs: ["live"] });
  await f.step("A12 D-18 warning: Mark paid before the brand paid 50% warns but allows", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=payouts");
    await rowOf(admin, code("a")).filter({ has: admin.getByRole("button", { name: "Mark paid" }) }).last().getByRole("button", { name: "Mark paid" }).click();
    const d = dialog(admin, new RegExp(`^Pay ${code("a")}`));
    await expect(d.getByText(/Mira's policy is to pay creators after/)).toBeVisible();
    await expect(d.getByText(/You can still mark it paid/)).toBeVisible();
    await expect(button(d, /^Mark PKR 50,000 paid$/)).toBeEnabled();
    await admin.keyboard.press("Escape");
  }, { needs: ["live"] });
  await f.step("A12 brand: campaign shows Live; library has View the live post", async () => {
    const brand = await brandPage();
    await brand.goto(`/app/brand/campaigns/${f.need("project_id")}`);
    await expect(brand.getByText("Live").filter({ visible: true }).first()).toBeVisible();
    await brand.goto("/app/brand/library");
    await expect(brand.getByText("View the live post").filter({ visible: true }).first()).toBeVisible();
    await expectNoLeak(brand, creatorSecrets(), "brand library");
  }, { needs: ["live"] });

  // ---------------- B9 report ----------------
  f.flow = "B";
  await f.step("B9 admin creates report, fills from project, adds a row", async () => {
    const admin = await S.as("admin");
    await projectTab(admin, "Reports");
    await button(admin, "New report").click();
    const d = dialog(admin, "New report");
    await d.getByLabel("Title").fill(`${tag} Report`);
    await d.getByLabel("Period start").fill(addDays(-7));
    await d.getByLabel("Period end").fill(today());
    await button(d, "Create report").click();
    await toast(admin, "Report created");
    await button(admin, "Fill from project").click();
    await button(admin, "Save report").click();
    await guardSaveAnyway(admin);
    await toast(admin, "Report saved");
    await button(admin, "Add row").click();
    const r = dialog(admin);
    await r.getByLabel("Creator").selectOption({ label: code("a") }).catch(async () => {
      await r.getByLabel("Creator").selectOption({ index: 1 });
    });
    for (const [label, v] of [["Views", "12000"], ["Reach", "9000"], ["Promo revenue (PKR)", "80000"], ["Internal cost (PKR)", "50000"]]) {
      const input = r.getByLabel(label, { exact: true });
      if (await input.count()) await input.fill(v);
    }
    await button(r, "Save row").click();
    await expect(admin.getByText("Mira only (internal costs) — never shown to the brand")).toBeVisible();
    f.set("report_made", "1");
  }, { needs: ["live"] });
  await f.step("B9 publish report (PDF made)", async () => {
    const admin = await S.as("admin");
    await button(admin, "Publish", true).filter({ visible: true }).first().click();
    await button(dialog(admin, "Publish this report?"), "Publish", true).click();
    await toast(admin, "Report published");
    await expect(admin.getByText(/Unpublish to edit/)).toBeVisible();
    f.set("report_published", "1");
  }, { needs: ["report_made"] });
  await f.step("B9 brand report: KPIs, codes only, PDF metadata neutral", async () => {
    const brand = await brandPage();
    await brand.goto("/app/brand/reports");
    await brand.getByText(`${tag} Report`).filter({ visible: true }).first().click();
    await expect(brand.getByText(/Costs use what you were billed/)).toBeVisible();
    await expect(brand.getByText(code("a")).filter({ visible: true }).first()).toBeVisible();
    await expectNoLeak(brand, [...creatorSecrets(), "Internal cost"], "brand report");
    const [dl] = await Promise.all([brand.waitForEvent("download"), button(brand, "Download PDF").click()]);
    const buf = Buffer.from(await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c as Buffer[])));
    await checkPdf(buf, creatorSecrets());
  }, { needs: ["report_published", "pw_brand"] });

  // ---------------- B10 / B11 invoice ----------------
  await f.step("B10 admin: new invoice, line per creator, Mira fee 20,000 min", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await button(admin, "New invoice").click();
    const d = dialog(admin, "New invoice");
    await d.getByRole("combobox").first().fill(`${tag} Brand`);
    await admin.getByRole("option", { name: new RegExp(`${tag} Brand`) }).filter({ visible: true }).first().click();
    await d.getByLabel("Project").selectOption({ label: f.need("project_title") }).catch(async () => {
      await d.getByLabel("Project").selectOption({ index: 1 });
    });
    await button(d, "Create draft").click();
    await toast(admin, "Draft created");
    const inv = dialog(admin, "Invoice");
    await button(inv, "Line per creator").click();
    await expect(inv.getByText(new RegExp(`Creator fee — ${code("a")}`)).filter({ visible: true }).first()).toBeVisible();
    await expect(inv.getByText(/20,000/).filter({ visible: true }).first()).toBeVisible();
    await expect(inv.getByText(/70,000/).filter({ visible: true }).first()).toBeVisible();
    f.set("invoice_draft", "1");
  }, { needs: ["contracted"] });
  await f.step("B10 issue invoice → Issued MIRA-…, locked, PDF", async () => {
    const admin = await S.as("admin");
    const inv = dialog(admin, "Invoice");
    await button(inv, "Issue", true).click();
    const d = dialog(admin, "Issue this invoice?");
    await d.getByLabel("Issue date").fill(today());
    await d.getByLabel("Due date").fill(addDays(14));
    await button(d, "Issue invoice").click();
    const issued = admin.getByText(/^Issued MIRA-\d{4}-\d+/).first();
    await expect(issued).toBeVisible();
    const t = await issued.innerText();
    f.set("invoice_no", t.match(/MIRA-\d{4}-\d+/)![0]);
    await expect(inv.getByRole("link", { name: "Open PDF" })).toBeVisible();
    await expect(button(inv, "Add line")).toHaveCount(0);
  }, { needs: ["invoice_draft"] });
  await f.step("B10 brand invoice: separate Creator fees / Mira fee, codes only", async () => {
    const brand = await brandPage();
    await brand.goto("/app/brand/invoices");
    await brand.getByText(f.need("invoice_no")).filter({ visible: true }).first().click();
    await expect(brand.getByText(/Mira fee/).filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText(/Creator fee/).filter({ visible: true }).first()).toBeVisible();
    await expect(button(brand, "Download PDF")).toBeVisible();
    await expectNoLeak(brand, creatorSecrets(), "brand invoice");
  }, { needs: ["invoice_no", "pw_brand"] });
  await f.step("B11 record 50% payment → Part paid (brand sees it)", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await admin.getByText(f.need("invoice_no")).filter({ visible: true }).first().click();
    const inv = dialog(admin, "Invoice");
    await inv.getByLabel("Amount (PKR)").fill("35000");
    await inv.getByLabel("Reference").fill("E2E-REF-1");
    await inv.locator('input[type="file"]').setInputFiles({ name: "proof.pdf", mimeType: "application/pdf", buffer: pdfWithMetadata(s.name_a ?? "x") });
    await button(inv, "Record payment", true).click();
    await toast(admin, "Payment recorded");
    await expect(inv.getByText("Part paid").filter({ visible: true }).first()).toBeVisible();
    const brand = await brandPage();
    await brand.goto("/app/brand/invoices");
    await expect(brand.getByText("Part paid").filter({ visible: true }).first()).toBeVisible();
    f.set("part_paid", "1");
  }, { needs: ["invoice_no"] });
  await f.step("B11 record the rest → Paid", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=invoices");
    await admin.getByText(f.need("invoice_no")).filter({ visible: true }).first().click();
    const inv = dialog(admin, "Invoice");
    await inv.getByLabel("Amount (PKR)").fill("35000");
    await button(inv, "Record payment", true).click();
    await toast(admin, "Payment recorded");
    await expect(inv.getByText("Paid", { exact: true }).filter({ visible: true }).first()).toBeVisible();
    // This invoice only: other E2E invoices of the brand (e.g. D2's) may still be unpaid.
    const brand = await brandPage();
    await brand.goto("/app/brand/invoices");
    const row = await findRow(brand, f.need("invoice_no"));
    await expect(row.getByText("Paid", { exact: true })).toBeVisible();
  }, { needs: ["part_paid"] });

  // ---------------- A13 payout ----------------
  f.flow = "A";
  await f.step("A13 Mark paid: Send to · Mira only shows JazzCash; paid", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/money?tab=payouts");
    // Visible row only: at 390px the desktop <tr> is hidden and the card is an <li>.
    const row = await findRow(admin, code("a"));
    await row.getByRole("button", { name: "Mark paid" }).click();
    const d = dialog(admin, new RegExp(`^Pay ${code("a")}`));
    await expect(d.getByText("Send to · Mira only")).toBeVisible();
    await expect(d.getByText(/JazzCash/i).filter({ visible: true }).first()).toBeVisible();
    await d.getByLabel("Method").selectOption("jazzcash").catch(() => undefined);
    await d.getByLabel("Paid on").fill(today());
    await d.getByLabel("Reference / transaction ID").fill("E2E-PAYOUT-1");
    await button(d, /^Mark PKR 50,000 paid$/).click();
    await toast(admin, "Payout marked paid");
    f.set("payout_paid", "1");
  }, { needs: ["live"] });
  await f.step("A13 creator: bell Payment sent; Payments shows Paid · JazzCash", async () => {
    const p = await S.as("a");
    await p.goto("/app/creator/payments");
    await expect(p.getByText(/Paid .*JazzCash/i).filter({ visible: true }).first()).toBeVisible();
    await p.getByRole("button", { name: "Notifications" }).filter({ visible: true }).first().click();
    await expect(p.getByText(/Payment sent/).filter({ visible: true }).first()).toBeVisible();
    await p.keyboard.press("Escape");
    const text = (await p.locator("main").innerText()).toLowerCase();
    for (const bad of ["mira fee", "invoice", "brand paid", "part paid"]) expect(text, `creator payments shows "${bad}"`).not.toContain(bad);
  }, { needs: ["payout_paid", "pw_a"] });

  // ---------------- B12 ----------------
  f.flow = "B";
  await f.step("B12 activate Social media → lead Won; brand sees it Active", async () => {
    const admin = await S.as("admin");
    await admin.goto("/app/admin/brands?tab=brands");
    await admin.getByRole("searchbox").first().fill(`${tag} Brand`);
    await admin.getByRole("button", { name: new RegExp(`^${tag} Brand`) }).filter({ visible: true }).first().click();
    const d = dialog(admin, `${tag} Brand`);
    await d.getByRole("tab", { name: "Services" }).click();
    await d.getByLabel(/^Social Media.* status$/).selectOption("active");
    await toast(admin, /Social Media.*: Active/);
    await admin.keyboard.press("Escape");
    await admin.goto("/app/admin/brands?tab=leads");
    await admin.getByLabel("Source").selectOption({ label: "Locked service" });
    await expect(admin.locator("tr, li").filter({ hasText: `${tag} Brand` }).getByText("Won").filter({ visible: true }).first()).toBeVisible();
    const brand = await brandPage();
    await brand.goto("/app/brand/services");
    await expect(brand.getByText(/Social Media/).filter({ visible: true }).first()).toBeVisible();
    await expect(brand.getByText("No active services yet.")).toHaveCount(0);
  }, { needs: ["requested"] });

  await S.close();
  f.done();
});

/**
 * The creator-name guard (flows "Possible issues" 19) fires because the run tag starts both the
 * test creators' legal names and the report title. Check it names only that tag, then save.
 */
async function guardSaveAnyway(admin: Page) {
  const g = admin.getByRole("dialog", { name: "This text may name a creator" });
  if (!(await g.waitFor({ timeout: 4000 }).then(() => true, () => false))) return;
  const hits = (await g.getByRole("listitem").allInnerTexts()).map((t) => t.trim().toLowerCase());
  for (const h of hits) expect(h, "guard flagged more than the shared E2E tag").toMatch(/^e2e-/);
  await g.getByRole("button", { name: "Save anyway" }).click();
}

/** PDF metadata must say "Mira Creators" (or be empty) and carry no creator identity. */
async function checkPdf(buf: Buffer, secrets: string[]) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(buf, { updateMetadata: false });
  const meta = [doc.getAuthor(), doc.getCreator(), doc.getProducer(), doc.getTitle()].filter(Boolean).join(" | ");
  for (const s of secrets) expect(meta.toLowerCase(), "PDF metadata names a creator").not.toContain(s.toLowerCase());
  expect(buf.toString("latin1")).not.toMatch(/<x:xmpmeta/);
  expect(meta === "" || /Mira Creators/.test(meta), `PDF metadata: ${meta}`).toBeTruthy();
}
