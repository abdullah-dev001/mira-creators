import { describe, expect, it } from "vitest";
import { adminNextStatuses } from "./format";

describe("adminNextStatuses", () => {
  it("keeps the current status first", () => {
    expect(adminNextStatuses("in_review", false)[0]).toBe("in_review");
  });
  it("never jumps from pending to published or sent", () => {
    const next = adminNextStatuses("pending", true);
    expect(next).not.toContain("published");
    expect(next).not.toContain("sent_to_brand");
    expect(next).not.toContain("approved_brand");
  });
  it("offers Published only with a post link", () => {
    expect(adminNextStatuses("approved_brand", false)).not.toContain("published");
    expect(adminNextStatuses("approved_brand", true)).toContain("published");
  });
});
