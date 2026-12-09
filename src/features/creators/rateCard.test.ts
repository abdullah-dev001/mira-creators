import { describe, expect, it } from "vitest";
import { parseRateCard, rateCardSchema, toRateCard } from "./rateCard";

describe("rate card", () => {
  it("parses only known numbers and a note", () => {
    expect(parseRateCard({ reel: 25000, post: "x", junk: 1, note: " Bundle ok " })).toEqual({
      reel: 25000,
      note: "Bundle ok",
    });
    expect(parseRateCard(null)).toEqual({});
    expect(parseRateCard([1])).toEqual({});
  });

  it("round-trips the form, empty → null", () => {
    const v = rateCardSchema.parse({ reel: "25,000", story_set: "", post: "8000", ugc_video: "", note: "" });
    expect(toRateCard(v)).toEqual({ reel: 25000, post: 8000 });
    const empty = rateCardSchema.parse({ reel: "", story_set: "", post: "", ugc_video: "", note: "" });
    expect(toRateCard(empty)).toBeNull();
  });

  it("refuses non-amounts", () => {
    expect(rateCardSchema.safeParse({ reel: "abc", story_set: "", post: "", ugc_video: "", note: "" }).success).toBe(false);
  });
});
