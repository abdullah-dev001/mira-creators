import { expect, test } from "vitest";
import { formatDate, formatPKR, formatPKRCompact } from "./format";

test("formatPKR uses South Asian grouping and drops paisa", () => {
  expect(formatPKR(120000.4)).toBe("PKR 1,20,000");
  expect(formatPKR(0)).toBe("PKR 0");
});

test("formatPKRCompact shortens thousands and lakhs", () => {
  expect(formatPKRCompact(96000)).toBe("PKR 96k");
  expect(formatPKRCompact(140000)).toBe("PKR 1.4L");
});

test("formatDate adds the year only when it differs", () => {
  const now = new Date(2026, 11, 8);
  expect(formatDate("2026-12-14", now)).toBe("14 Dec");
  expect(formatDate("2027-01-02", now)).toBe("2 Jan 2027");
});
