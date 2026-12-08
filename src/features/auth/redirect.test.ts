import { describe, expect, it } from "vitest";
import { accountPath, safeNext } from "./redirect";

describe("safeNext", () => {
  it("keeps internal paths", () => {
    expect(safeNext("/app/brand")).toBe("/app/brand");
    expect(safeNext("/app/admin?tab=users#top")).toBe("/app/admin?tab=users#top");
  });

  it.each([
    null,
    "",
    "app",
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/..//evil.com",
    "javascript:alert(1)",
    "/login",
    "/signup?x=1",
  ])("falls back to /app for %j", (next) => {
    expect(safeNext(next)).toBe("/app");
  });
});

describe("accountPath", () => {
  const base = { role: "brand", status: "active", must_change_password: false } as const;

  it("sends each account to the right place", () => {
    expect(accountPath(base)).toBe("/app/brand");
    expect(accountPath({ ...base, status: "pending" })).toBe("/pending");
    expect(accountPath({ ...base, must_change_password: true })).toBe("/change-password");
    expect(accountPath({ ...base, status: "suspended", must_change_password: true })).toBe(
      "suspended",
    );
  });
});
