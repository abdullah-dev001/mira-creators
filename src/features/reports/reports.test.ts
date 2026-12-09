import { describe, expect, it } from "vitest";
import { csvCell, parseMetricsCsv, templateCsv, toCsv } from "./csv";
import { fmtCount, fmtCpv, internalTotals, pdfFileName } from "./format";

const codes = new Map([["LH-07", "cc-1"]]);

describe("parseMetricsCsv", () => {
  it("parses valid rows with South Asian grouped numbers", () => {
    const csv = 'creator_code,platform,views,promo_revenue\nlh-07,Instagram,"1,20,000",4500.50\n';
    const { rows, fileErrors } = parseMetricsCsv(csv, codes);
    expect(fileErrors).toEqual([]);
    expect(rows[0].errors).toEqual([]);
    expect(rows[0].values).toMatchObject({
      campaign_creator_id: "cc-1",
      platform: "instagram",
      views: 120000,
      promo_revenue: 4500.5,
      reach: null,
    });
  });

  it("refuses unknown columns (strict whitelist)", () => {
    const { fileErrors } = parseMetricsCsv(
      "creator_code,views,creator_phone\nLH-07,1,0300\n",
      codes,
    );
    expect(fileErrors[0]).toMatch(/creator_phone/);
  });

  it("flags bad numbers, formulas and unknown codes per row", () => {
    const csv =
      "creator_code,label,views,likes\nLH-07,,-5,1.5\nZZ-01,,10,1\n,=cmd(),=1+1,2\n,,3,3\n";
    const { rows } = parseMetricsCsv(csv, codes);
    expect(rows[0].errors.join()).toMatch(/views cannot be negative/);
    expect(rows[0].errors.join()).toMatch(/likes must be a whole number/);
    expect(rows[1].errors.join()).toMatch(/ZZ-01 is not on this project/);
    expect(rows[2].errors.join()).toMatch(/views must be a whole number/);
    expect(rows[3].errors.join()).toMatch(/creator_code or a label/);
    expect(rows.every((r) => r.values === null)).toBe(true);
  });

  it("caps the row count", () => {
    const body = Array.from({ length: 301 }, (_, i) => `post ${i},1`).join("\n");
    expect(parseMetricsCsv(`label,views\n${body}\n`, codes).fileErrors.join()).toMatch(/300/);
  });

  it("accepts its own template", () => {
    const { rows, fileErrors } = parseMetricsCsv(templateCsv(), codes);
    expect(fileErrors).toEqual([]);
    expect(rows[0].errors).toEqual([]);
  });
});

describe("csv export", () => {
  it("neutralises formula cells", () => {
    for (const bad of ["=HYPERLINK(1)", "+1", "-1+1", "@SUM(A1)", "\tx"]) {
      expect(csvCell(bad).replace(/^"/, "")).toMatch(/^'/);
    }
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell('a "q", b')).toBe('"a ""q"", b"');
    expect(toCsv(["a"], [[null]])).toBe("a\r\n\r\n");
  });
});

describe("format", () => {
  it("groups the South Asian way and keeps paisa for CPV", () => {
    expect(fmtCount(1200000)).toBe("12,00,000");
    expect(fmtCpv(0.4166)).toBe("PKR 0.42");
    expect(fmtCount(null)).toBe("—");
  });

  it("computes internal totals only from internal cost", () => {
    expect(internalTotals([{ views: 10000, promo_revenue: 90000, internal_cost: 30000 }])).toEqual({
      cost: 30000,
      cpv: 3,
      roas: 3,
    });
  });

  it("names the PDF safely", () => {
    expect(pdfFileName("Noor Lawn", "Eid / Report!", "2026-11-30")).toBe(
      "noor-lawn-eid-report-2026-11.pdf",
    );
  });
});
