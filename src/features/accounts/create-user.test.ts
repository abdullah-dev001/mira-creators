import { describe, expect, it, vi } from "vitest";
import {
  authorizeAdmin,
  createUserSchema,
  generateTempPassword,
} from "../../../supabase/functions/_shared/create-user";

const deps = (profile: { role: string; status: string } | null, userId: string | null = "u1") => ({
  userIdFromToken: vi.fn(async () => userId),
  profile: vi.fn(async () => profile),
});

describe("authorizeAdmin (admin-create-user)", () => {
  it("accepts only an active admin", async () => {
    expect(await authorizeAdmin("Bearer t", deps({ role: "admin", status: "active" }))).toBe("u1");
  });

  it.each([
    ["brand", "active"],
    ["creator", "active"],
    ["admin", "pending"],
    ["admin", "suspended"],
  ])("rejects role %s with status %s", async (role, status) => {
    expect(await authorizeAdmin("Bearer t", deps({ role, status }))).toBeNull();
  });

  it("rejects a missing header, an invalid token and a missing profile", async () => {
    const d = deps({ role: "admin", status: "active" });
    expect(await authorizeAdmin(null, d)).toBeNull();
    expect(await authorizeAdmin("Basic abc", d)).toBeNull();
    expect(d.userIdFromToken).not.toHaveBeenCalled();
    expect(
      await authorizeAdmin("Bearer t", deps({ role: "admin", status: "active" }, null)),
    ).toBeNull();
    expect(await authorizeAdmin("Bearer t", deps(null))).toBeNull();
  });

  it("checks the database profile, not token claims", async () => {
    const d = deps({ role: "brand", status: "active" });
    await authorizeAdmin("Bearer t", d);
    expect(d.profile).toHaveBeenCalledWith("u1");
  });

  it("treats a failing lookup as not allowed", async () => {
    const d = {
      userIdFromToken: async () => "u1",
      profile: async () => {
        throw new Error("db down");
      },
    };
    expect(await authorizeAdmin("Bearer t", d)).toBeNull();
  });
});

describe("generateTempPassword", () => {
  it("is 16 characters without look-alikes", () => {
    const p = generateTempPassword();
    expect(p).toHaveLength(16);
    expect(p).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
  });

  it("is different every time", () => {
    const seen = new Set(Array.from({ length: 200 }, () => generateTempPassword()));
    expect(seen.size).toBe(200);
  });
});

describe("createUserSchema", () => {
  const id = "00000000-0000-4000-a000-000000000001";
  it("needs the link for the role", () => {
    expect(
      createUserSchema.safeParse({ role: "brand", email: "a@b.co", full_name: "A", brand_id: id })
        .success,
    ).toBe(true);
    expect(
      createUserSchema.safeParse({ role: "brand", email: "a@b.co", full_name: "A", creator_id: id })
        .success,
    ).toBe(false);
    expect(
      createUserSchema.safeParse({ role: "admin", email: "a@b.co", full_name: "A", brand_id: id })
        .success,
    ).toBe(false);
  });
});
