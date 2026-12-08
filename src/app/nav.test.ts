import { matchRoutes } from "react-router";
import { describe, expect, it } from "vitest";
import { messagesPath, nav, navHref, pageTitle } from "./nav";
import { routes } from "./routes";

const roles = ["admin", "brand", "creator"] as const;
const matched = (href: string) => matchRoutes(routes, href)?.at(-1)?.route.path;

describe.each(roles)("%s menu", (role) => {
  it("has a real page behind every link", () => {
    for (const item of nav[role].items) {
      const route = matched(navHref(role, item.path));
      expect(route, item.label).not.toBe("*");
    }
    expect(matched(navHref(role, "profile"))).toBe("profile");
    expect(matched(navHref(role, messagesPath(role)))).toBe(messagesPath(role));
    expect(matched(navHref(role, "nope"))).toBe("*");
  });

  it("fits the phone tab bar", () => {
    const tabs = nav[role].items.filter((i) => i.tab).length + (nav[role].moreTab ? 1 : 0);
    expect(tabs).toBeLessThanOrEqual(5);
  });
});

describe("pageTitle", () => {
  it("names the current page", () => {
    expect(pageTitle("creator", "/app/creator")).toBe("My work");
    expect(pageTitle("admin", "/app/admin/money")).toBe("Invoices & payouts");
    expect(pageTitle("brand", "/app/brand/nope")).toBe("Page not found");
  });
});
