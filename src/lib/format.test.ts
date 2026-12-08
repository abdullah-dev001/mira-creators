import { expect, test } from "vitest";
import { formatPKR } from "./format";

test("formatPKR groups thousands and drops paisa", () => {
  expect(formatPKR(1500000.4)).toBe("PKR 1,500,000");
  expect(formatPKR(0)).toBe("PKR 0");
});
