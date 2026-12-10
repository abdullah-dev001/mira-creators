import { describe, expect, it } from "vitest";
import { audienceText, isHttpsUrl, postState, replyErrorText, whatsappText } from "./format";
import { postSchema, replySchema } from "./schemas";

const form = {
  body: "Hello",
  link_url: "",
  pinned: false,
  expires_at: "",
  audience: "everyone" as const,
  cities: [],
  niches: [],
  notify_again: false,
};

describe("whatsappText", () => {
  it("is the text, then the link on its own line", () => {
    expect(whatsappText({ body: "  Big news  ", link_url: "https://x.pk/a" })).toBe(
      "Big news\n\nhttps://x.pk/a",
    );
    expect(whatsappText({ body: "Only text", link_url: null })).toBe("Only text");
  });
});

describe("links", () => {
  it("accepts only https", () => {
    expect(isHttpsUrl("https://miracreators.online/x")).toBe(true);
    expect(isHttpsUrl("http://miracreators.online")).toBe(false);
    expect(isHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpsUrl("https://a.pk/<script>")).toBe(false);
    expect(postSchema.safeParse({ ...form, link_url: "ftp://x" }).success).toBe(false);
    expect(postSchema.safeParse({ ...form, link_url: "https://x.pk" }).success).toBe(true);
  });
});

describe("limits", () => {
  it("caps posts at 2000 and replies at 1000", () => {
    expect(postSchema.safeParse({ ...form, body: "a".repeat(2001) }).success).toBe(false);
    expect(postSchema.safeParse({ ...form, body: "   " }).success).toBe(false);
    expect(replySchema.safeParse("a".repeat(1000)).success).toBe(true);
    expect(replySchema.safeParse("a".repeat(1001)).success).toBe(false);
  });
});

describe("audienceText", () => {
  it("describes who sees a post", () => {
    expect(audienceText("brands", ["lahore"])).toBe("All brands");
    expect(audienceText("creators", ["lahore", "karachi"], ["skincare"])).toBe(
      "Creators · Lahore, Karachi · skincare",
    );
    expect(audienceText("everyone")).toBe("Everyone");
    expect(audienceText("everyone", ["lahore"])).toBe("All brands + creators · Lahore");
  });
});

describe("postState", () => {
  it("shows expired posts as expired", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(postState({ status: "published", expires_at: "2026-12-10T11:00:00Z" }, now)).toBe(
      "expired",
    );
    expect(postState({ status: "published", expires_at: null }, now)).toBe("published");
    expect(postState({ status: "draft", expires_at: "2026-12-01T00:00:00Z" }, now)).toBe("draft");
  });
});

describe("replyErrorText", () => {
  it("never shows a raw database error", () => {
    expect(replyErrorText({ message: "MESSAGE_RATE_LIMIT" })).toMatch(/too fast/);
    expect(replyErrorText({ message: "MESSAGE_TOO_LONG" })).toMatch(/1,000|1000/);
    expect(replyErrorText({ code: "42501", message: "not allowed" })).toMatch(
      /no longer available/,
    );
    expect(replyErrorText({ message: "relation public.x does not exist" })).toMatch(
      /Couldn't send/,
    );
  });
});
