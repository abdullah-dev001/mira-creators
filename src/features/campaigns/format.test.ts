import { describe, expect, it } from "vitest";
import { calcAgencyFee, codePrefix, promoCode } from "./format";

describe("calcAgencyFee", () => {
  it("takes the percentage of creator fees", () => {
    expect(calcAgencyFee(100_000, 20, 20_000)).toBe(20_000);
    expect(calcAgencyFee(250_000, 20, 20_000)).toBe(50_000);
  });
  it("never goes below the minimum", () => {
    expect(calcAgencyFee(30_000, 20, 20_000)).toBe(20_000);
  });
  it("is 0 when there are no creator fees", () => {
    expect(calcAgencyFee(0, 20, 20_000)).toBe(0);
  });
});

describe("promoCode", () => {
  it("joins the brand's first word and the creator code", () => {
    expect(promoCode("Noor Lawn", "LH-07")).toBe("NOOR-LH07");
    expect(promoCode("Dewy Skin Co.", "KR-12")).toBe("DEWY-KR12");
  });
  it("matches the database rule", () => {
    expect(promoCode("Ümit's", "IS-03")).toMatch(/^[A-Z0-9-]{2,40}$/);
  });
});

it("codePrefix", () => expect(codePrefix("LH-07")).toBe("LH"));
