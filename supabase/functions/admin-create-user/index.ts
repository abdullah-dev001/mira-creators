// Admin creates a login for a brand member or a creator, with a random temp password.
// 1. Caller checks (JWT + active admin in the database) are in _shared/admin-handler.ts.
// 2. Create the auth user (email confirmed), activate the profile, link brand/creator, and only
//    then set must_change_password (a password write clears that flag).
// 3. Return the password once. It is never stored by us or logged. Errors are generic.
import { serveAdmin } from "../_shared/admin-handler.ts";
import {
  CREATE_USER_ERROR,
  createUserSchema,
  generateTempPassword,
} from "../_shared/create-user.ts";

serveAdmin(CREATE_USER_ERROR, async (raw, db, reply) => {
  const parsed = createUserSchema.safeParse(raw);
  if (!parsed.success) return reply(400);
  const input = parsed.data;

  // The target must exist (and a creator must not have a login yet) before any user is created.
  if (input.role === "brand") {
    const { data } = await db.from("brands").select("id").eq("id", input.brand_id).maybeSingle();
    if (!data) return reply(400);
  } else {
    const { data } = await db
      .from("creators")
      .select("id, user_id")
      .eq("id", input.creator_id)
      .maybeSingle();
    if (!data || data.user_id) return reply(400);
  }

  const password = generateTempPassword();
  const created = await db.auth.admin.createUser({
    email: input.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: input.full_name, role: input.role },
  });
  const userId = created.data.user?.id;
  if (created.error || !userId) return reply(400);

  const steps = async () => {
    const profile = await db
      .from("profiles")
      .update({ role: input.role, status: "active", full_name: input.full_name })
      .eq("id", userId);
    if (profile.error) return false;

    if (input.role === "brand") {
      const link = await db
        .from("brand_members")
        .insert({ brand_id: input.brand_id, user_id: userId, member_role: input.member_role });
      if (link.error) return false;
    } else {
      const link = await db
        .from("creators")
        .update({ user_id: userId })
        .eq("id", input.creator_id)
        .is("user_id", null)
        .select("id");
      if (link.error || link.data.length !== 1) return false;
    }

    // Last: after the password was written, so the password-change trigger cannot clear it.
    const flag = await db.from("profiles").update({ must_change_password: true }).eq("id", userId);
    return !flag.error;
  };

  if (!(await steps())) {
    await db.auth.admin.deleteUser(userId); // profile + links go with it (on delete cascade / set null)
    return reply(500);
  }

  return reply(200, { user_id: userId, password });
});
