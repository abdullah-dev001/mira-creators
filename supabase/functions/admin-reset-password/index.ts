// Admin resets the password of a brand member or creator login (never an admin's).
// Caller checks are in _shared/admin-handler.ts, target rules in _shared/reset-password.ts.
// The new temp password is returned once; it is never stored by us or logged.
import { serveAdmin } from "../_shared/admin-handler.ts";
import { RESET_PASSWORD_ERROR, resetPassword } from "../_shared/reset-password.ts";

serveAdmin(RESET_PASSWORD_ERROR, async (body, db, reply) => {
  const result = await resetPassword(body, {
    target: async (userId) => {
      const profile = await db.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (!profile.data) return null;
      const user = await db.auth.admin.getUserById(userId);
      const email = user.data.user?.email;
      return email ? { role: profile.data.role as string, email } : null;
    },
    setPassword: async (userId, password) =>
      !(await db.auth.admin.updateUserById(userId, { password })).error,
    requireChange: async (userId) =>
      !(await db.from("profiles").update({ must_change_password: true }).eq("id", userId)).error,
  });
  return result.status === 200
    ? reply(200, { email: result.email, password: result.password })
    : reply(result.status);
});
