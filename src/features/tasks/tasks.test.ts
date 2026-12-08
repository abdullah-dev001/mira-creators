import { describe, expect, it } from "vitest";
import { kitSchema } from "@/features/media-kit/schemas";
import type { Task } from "./api";
import { dueLabel } from "./format";
import { driveDraftSchema, isPostUrl } from "./schemas";

describe("isPostUrl", () => {
  it("accepts live post links on the four platforms", () => {
    expect(isPostUrl("https://www.instagram.com/reel/abc/")).toBe(true);
    expect(isPostUrl("https://vm.tiktok.com/xyz")).toBe(true);
    expect(isPostUrl("https://youtu.be/abc")).toBe(true);
    expect(isPostUrl("https://m.facebook.com/x")).toBe(true);
  });
  it("refuses other or look-alike hosts and plain http", () => {
    expect(isPostUrl("http://instagram.com/p/x")).toBe(false);
    expect(isPostUrl("https://instagram.com.evil.io/p/x")).toBe(false);
    expect(isPostUrl("https://evil.com/instagram.com")).toBe(false);
    expect(isPostUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("driveDraftSchema", () => {
  it("needs one Drive file link", () => {
    const ok = driveDraftSchema.safeParse({
      url: "https://drive.google.com/file/d/abc123/view?usp=sharing",
      note: "",
    });
    expect(ok.success).toBe(true);
    expect(driveDraftSchema.safeParse({ url: "https://dropbox.com/x", note: "" }).success).toBe(
      false,
    );
    expect(
      driveDraftSchema.safeParse({ url: "https://drive.google.com/drive/folders/abc", note: "" })
        .success,
    ).toBe(false);
  });
});

describe("kitSchema", () => {
  const base = {
    enabled: true,
    display_name: "",
    headline: "",
    contact_line: "",
    show_city: true,
    show_niches: true,
    show_styles: true,
    show_platforms: true,
    show_tier: true,
    show_followers: true,
    show_engagement: true,
    show_audience: true,
  };
  it("refuses anything shaped like a creator code", () => {
    expect(kitSchema.safeParse({ ...base, headline: "I am LH-07" }).success).toBe(false);
    expect(kitSchema.safeParse({ ...base, display_name: "kr – 04" }).success).toBe(false);
    expect(kitSchema.safeParse({ ...base, headline: "Lawn try-on reels, 25k followers" }).success).toBe(
      true,
    );
  });
});

describe("dueLabel", () => {
  const task = (due: string): Task =>
    ({ can_upload: true, due_date: due }) as unknown as Task;
  const now = new Date(2026, 11, 9);
  it("counts days to the earliest open draft", () => {
    expect(dueLabel([task("2026-12-11"), task("2026-12-20")], now)).toBe("Draft due in 2 days");
    expect(dueLabel([task("2026-12-09")], now)).toBe("Draft due today");
    expect(dueLabel([task("2026-12-08")], now)).toBe("Draft 1 day late");
    expect(dueLabel([], now)).toBeNull();
  });
});
