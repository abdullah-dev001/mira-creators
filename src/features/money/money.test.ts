import { describe, expect, it } from "vitest";
import { calcAgencyFee } from "@/features/campaigns/format";
import { invoiceFileName, isOverdue, payoutDetails, payoutWarning, pkr, pkToday } from "./format";

describe("Mira fee (same rule as the database)", () => {
  it("is 20% with a PKR 20,000 minimum", () => {
    expect(calcAgencyFee(100000, 20, 20000)).toBe(20000);
    expect(calcAgencyFee(60000, 20, 20000)).toBe(20000);
    expect(calcAgencyFee(150000, 20, 20000)).toBe(30000);
    expect(calcAgencyFee(0, 20, 20000)).toBe(0);
  });
});

describe("pkr", () => {
  it("uses South Asian grouping and keeps paisa only when present", () => {
    expect(pkr(120000)).toBe("PKR 1,20,000");
    expect(pkr("1250.5")).toBe("PKR 1,250.50");
    expect(pkr(null)).toBe("PKR 0");
  });
});

describe("isOverdue", () => {
  it("only unpaid invoices past their due date", () => {
    expect(isOverdue({ status: "sent", due_date: "2026-12-01" }, "2026-12-09")).toBe(true);
    expect(isOverdue({ status: "partially_paid", due_date: "2026-12-09" }, "2026-12-09")).toBe(
      false,
    );
    expect(isOverdue({ status: "paid", due_date: "2026-12-01" }, "2026-12-09")).toBe(false);
    expect(isOverdue({ status: "void", due_date: "2026-12-01" }, "2026-12-09")).toBe(false);
  });
  it("uses the Pakistan date", () => {
    expect(pkToday(new Date("2026-12-09T20:00:00Z"))).toBe("2026-12-10");
  });
});

describe("payoutWarning (D-18)", () => {
  it("warns below 50% or with no invoice, never blocks", () => {
    expect(payoutWarning({ invoiced: 0, paid: 0 })).toMatch(/no issued invoice/);
    expect(payoutWarning({ invoiced: 120000, paid: 50000 })).toMatch(/41%/);
    expect(payoutWarning({ invoiced: "120000", paid: "60000" })).toBeNull();
  });
});

describe("payoutDetails", () => {
  it("lists the creator's account fields for admin", () => {
    expect(
      payoutDetails(
        "jazzcash",
        { number: "0300 1234567", account_title: "Ayesha K" },
        "Ayesha Khan",
      ),
    ).toEqual([
      ["Name", "Ayesha Khan"],
      ["Method", "JazzCash"],
      ["Number", "0300 1234567"],
      ["Account title", "Ayesha K"],
    ]);
  });
});

describe("invoiceFileName", () => {
  it("is safe", () => {
    expect(invoiceFileName("Noor / Lawn", "MIRA-2026-0001")).toBe("noor-lawn-mira-2026-0001.pdf");
  });
});
