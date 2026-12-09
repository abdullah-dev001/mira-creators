import { describe, expect, it } from "vitest";
import { MESSAGE_MAX, fileSize, sendErrorText, splitLinks, startsGroup } from "./format";
import { sendMessageSchema } from "./schemas";

describe("splitLinks", () => {
  it("turns https links into link parts, keeps the rest as text", () => {
    expect(splitLinks("Brief: https://drive.google.com/x/view. Thanks")).toEqual([
      { kind: "text", value: "Brief: " },
      { kind: "link", value: "https://drive.google.com/x/view" },
      { kind: "text", value: ". Thanks" },
    ]);
  });

  it("never links other schemes", () => {
    for (const text of ["javascript:alert(1)", "http://example.com", "data:text/html,x"]) {
      expect(splitLinks(text).every((s) => s.kind === "text")).toBe(true);
    }
  });

  it("keeps HTML as plain text", () => {
    expect(splitLinks("<img src=x onerror=alert(1)>")).toEqual([
      { kind: "text", value: "<img src=x onerror=alert(1)>" },
    ]);
  });
});

describe("sendErrorText", () => {
  it("maps database refusals to friendly lines", () => {
    expect(sendErrorText({ code: "P0001", message: "MESSAGE_RATE_LIMIT" })).toBe(
      "You're sending too fast, wait a minute.",
    );
    expect(sendErrorText({ code: "P0001", message: "MESSAGE_TOO_LONG" })).toMatch(/too long/);
    expect(sendErrorText(new Error("size"))).toMatch(/10 MB/);
    expect(sendErrorText({ code: "42501", message: "new row violates row-level security" })).toBe(
      "You can't send messages in this conversation.",
    );
    expect(sendErrorText(new TypeError("Failed to fetch"))).toMatch(/connection/);
  });

  it("never shows the raw database text", () => {
    const raw = 'duplicate key value violates unique constraint "messages_pkey"';
    expect(sendErrorText({ code: "23505", message: raw })).not.toContain("constraint");
  });
});

describe("sendMessageSchema", () => {
  it("checks length, files and empty messages", () => {
    expect(sendMessageSchema.safeParse({ body: "hi", files: [] }).success).toBe(true);
    expect(sendMessageSchema.safeParse({ body: "  ", files: [] }).success).toBe(false);
    const long = sendMessageSchema.safeParse({ body: "a".repeat(MESSAGE_MAX + 1), files: [] });
    expect(long.success).toBe(false);
    expect(long.error?.issues[0]?.message).toBe("too-long");
  });
});

describe("helpers", () => {
  it("groups messages from one sender within 5 minutes", () => {
    const a = { sender_label: "You", created_at: "2026-12-09T10:00:00Z" };
    expect(startsGroup(undefined, a)).toBe(true);
    expect(startsGroup(a, { ...a, created_at: "2026-12-09T10:04:00Z" })).toBe(false);
    expect(startsGroup(a, { ...a, created_at: "2026-12-09T10:06:00Z" })).toBe(true);
    expect(startsGroup(a, { ...a, sender_label: "Mira team" })).toBe(true);
  });

  it("formats file sizes", () => {
    expect(fileSize(2_400_000)).toBe("2.3 MB");
    expect(fileSize(300)).toBe("1 KB");
  });
});
