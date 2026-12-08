import { describe, expect, it } from "vitest";
import { pageMeta, prerenderPaths } from "../prerender-meta";
import {
  briefSchema,
  creatorApplicationSchema,
  envelopeSchema,
  normalizeHandle,
  normalizePkWhatsapp,
} from "./shared";

describe("normalizePkWhatsapp", () => {
  it.each([
    ["0300 1234567", "+923001234567"],
    ["03001234567", "+923001234567"],
    ["+92 300 1234567", "+923001234567"],
    ["0092-300-1234567", "+923001234567"],
    ["923001234567", "+923001234567"],
    ["(0321) 123 4567", "+923211234567"],
  ])("%s → %s", (raw, out) => expect(normalizePkWhatsapp(raw)).toBe(out));

  it.each(["", "12345", "0423 1234567", "+44 7700 900123", "0300123456", "030012345678"])(
    "rejects %s",
    (raw) => expect(normalizePkWhatsapp(raw)).toBeNull(),
  );
});

describe("normalizeHandle", () => {
  it.each([
    ["@sana.styles", "sana.styles"],
    ["https://www.instagram.com/sana_styles/?hl=en", "sana_styles"],
    ["instagram.com/sana", "sana"],
    ["https://www.tiktok.com/@sana.k", "sana.k"],
  ])("%s → %s", (raw, out) => expect(normalizeHandle(raw)).toBe(out));

  it.each(["", "a", "javascript:alert(1)", "<script>", "name with space", "x".repeat(31)])(
    "rejects %s",
    (raw) => expect(normalizeHandle(raw)).toBeNull(),
  );
});

const brief = {
  name: "Ayesha",
  company: "Lawn Co",
  email: " Ayesha@Example.com ",
  phone: "0300 1234567",
  service_key: "",
  budget_range: "",
  launch_date: "",
  message: "",
};

describe("briefSchema", () => {
  it("normalizes a valid brief", () => {
    const out = briefSchema.parse(brief);
    expect(out).toMatchObject({ email: "ayesha@example.com", phone: "+923001234567" });
    expect(out.service_key).toBeUndefined();
    expect(out.message).toBeUndefined();
  });

  it("accepts its own output (the server re-parses what the website sends)", () => {
    const out = briefSchema.parse({ ...brief, service_key: "ugc", budget_range: "Not sure yet" });
    expect(briefSchema.parse(JSON.parse(JSON.stringify(out)))).toEqual(out);
  });

  it("rejects bad input", () => {
    expect(briefSchema.safeParse({ ...brief, phone: "12345" }).success).toBe(false);
    expect(briefSchema.safeParse({ ...brief, email: "nope" }).success).toBe(false);
    expect(briefSchema.safeParse({ ...brief, service_key: "hacking" }).success).toBe(false);
    expect(briefSchema.safeParse({ ...brief, budget_range: "PKR 1" }).success).toBe(false);
    expect(briefSchema.safeParse({ ...brief, message: "x".repeat(2001) }).success).toBe(false);
    expect(briefSchema.safeParse({ ...brief, name: "x".repeat(121) }).success).toBe(false);
  });
});

const application = {
  full_name: "Sana",
  city: "Lahore",
  instagram_handle: "@sana.styles",
  tiktok_handle: "",
  followers: "10k – 50k",
  niches: ["Skincare"],
  phone: "03211234567",
  email: "",
  message: "",
};

describe("creatorApplicationSchema", () => {
  it("normalizes a valid application", () => {
    const out = creatorApplicationSchema.parse(application);
    expect(out).toMatchObject({ instagram_handle: "sana.styles", phone: "+923211234567" });
    expect(out.tiktok_handle).toBeUndefined();
    expect(out.email).toBeUndefined();
    expect(creatorApplicationSchema.parse(JSON.parse(JSON.stringify(out)))).toEqual(out);
  });

  it("needs Instagram or TikTok, a niche and a follower range", () => {
    expect(creatorApplicationSchema.safeParse({ ...application, instagram_handle: "" }).success).toBe(
      false,
    );
    expect(creatorApplicationSchema.safeParse({ ...application, niches: [] }).success).toBe(false);
    expect(creatorApplicationSchema.safeParse({ ...application, followers: "" }).success).toBe(false);
    expect(
      creatorApplicationSchema.safeParse({ ...application, niches: ["<b>hack</b>"] }).success,
    ).toBe(false);
  });
});

describe("envelopeSchema", () => {
  it("only allows known utm keys", () => {
    const base = { data: {}, token: "t" };
    expect(envelopeSchema.safeParse({ ...base, utm: { utm_source: "ig" } }).success).toBe(true);
    expect(envelopeSchema.safeParse({ ...base, utm: { evil: "x" } }).success).toBe(false);
    expect(envelopeSchema.safeParse({ ...base, token: "" }).success).toBe(false);
  });
});

describe("form pages", () => {
  it("are prerendered with their own meta", () => {
    expect(prerenderPaths).toEqual(expect.arrayContaining(["/brief", "/creators/apply"]));
    expect(pageMeta("/brief").url).toBe("https://miracreators.online/brief");
    expect(pageMeta("/creators/apply/").title).toContain("creator");
  });
});
