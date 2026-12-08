import { describe, expect, it, vi } from "vitest";
import { authorizeAdmin } from "../../../supabase/functions/_shared/create-user";
import { resetPassword } from "../../../supabase/functions/_shared/reset-password";

const user_id = "00000000-0000-4000-a000-000000000001";
const deps = (role: string | null) => ({
  target: vi.fn(async () => (role ? { role, email: "a@b.co" } : null)),
  setPassword: vi.fn(async () => true),
  requireChange: vi.fn(async () => true),
});

describe("admin-reset-password", () => {
  it.each(["brand", "creator"])(
    "is closed to a %s caller (the function answers 401)",
    async (role) => {
      const caller = await authorizeAdmin("Bearer t", {
        userIdFromToken: async () => "u1",
        profile: async () => ({ role, status: "active" }),
      });
      expect(caller).toBeNull();
    },
  );

  it.each(["brand", "creator"])("resets a %s login, flag set after the password", async (role) => {
    const d = deps(role);
    const result = await resetPassword({ user_id }, d);
    expect(result).toMatchObject({ status: 200, email: "a@b.co" });
    if (result.status === 200) expect(result.password).toHaveLength(16);
    expect(d.setPassword.mock.invocationCallOrder[0]).toBeLessThan(
      d.requireChange.mock.invocationCallOrder[0],
    );
  });

  it("never resets an admin", async () => {
    const d = deps("admin");
    expect(await resetPassword({ user_id }, d)).toEqual({ status: 403 });
    expect(d.setPassword).not.toHaveBeenCalled();
  });

  it("rejects an unknown user and a bad body", async () => {
    const d = deps(null);
    expect(await resetPassword({ user_id }, d)).toEqual({ status: 400 });
    expect(await resetPassword({ user_id: "x" }, d)).toEqual({ status: 400 });
    expect(d.setPassword).not.toHaveBeenCalled();
  });

  it("returns no password when a step fails", async () => {
    const d = { ...deps("brand"), requireChange: vi.fn(async () => false) };
    expect(await resetPassword({ user_id }, d)).toEqual({ status: 500 });
  });
});
