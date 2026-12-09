import { describe, expect, it } from "vitest";
import { APP_PATH } from "@/features/pwa/paths";
import { GUIDE_SNOOZE_MS, iosGuideDue } from "@/features/pwa/install";
import { activityText, safeLink } from "./format";

describe("activityText", () => {
  it("describes known actions from safe meta", () => {
    expect(activityText("creator_approved", { code: "LH-08" })).toBe("LH-08 approved");
    expect(activityText("invoice_issued", { number: "MIRA-2026-0001" })).toBe(
      "Invoice MIRA-2026-0001 issued",
    );
    expect(activityText("stage_changed", { from: "shortlist", to: "contracting" })).toMatch(/→/);
  });
  it("falls back for unknown actions and bad meta", () => {
    expect(activityText("something_new", null)).toBeTruthy();
    expect(activityText("creator_passed", "x")).toBe(" passed");
  });
});

describe("safeLink", () => {
  it("only follows in-app links", () => {
    expect(safeLink("/app/brand/approvals?tab=drafts")).toBe("/app/brand/approvals?tab=drafts");
    expect(safeLink("https://evil.example/app/brand")).toBeNull();
    expect(safeLink("//evil.example")).toBeNull();
    expect(safeLink("/application")).toBeNull();
    expect(safeLink(null)).toBeNull();
  });
});

describe("PWA scope", () => {
  it("registers only in the app area", () => {
    for (const p of [
      "/app",
      "/app/brand",
      "/login",
      "/signup",
      "/pending",
      "/forgot-password",
      "/reset-password",
    ]) {
      expect(APP_PATH.test(p)).toBe(true);
    }
    for (const p of [
      "/",
      "/brief",
      "/creators/apply",
      "/services/ugc-videos",
      "/kit/abc",
      "/apply",
    ]) {
      expect(APP_PATH.test(p)).toBe(false);
    }
  });
  it("iOS guide comes back after 14 days", () => {
    const now = 1_000_000_000_000;
    const at = (v: number | null) => ({ getItem: () => (v === null ? null : String(v)) });
    expect(iosGuideDue(now, at(null))).toBe(true);
    expect(iosGuideDue(now, at(now - 1000))).toBe(false);
    expect(iosGuideDue(now, at(now - GUIDE_SNOOZE_MS - 1))).toBe(true);
  });
});
