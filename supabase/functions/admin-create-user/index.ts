// Admin creates a login for a brand member or a creator, with a random temp password.
// 1. JWT verified by the gateway (verify_jwt) and again here with Supabase Auth.
// 2. The caller must be an active admin in public.profiles (database, not token claims).
// 3. Create the auth user (email confirmed), activate the profile, link brand/creator, and only
//    then set must_change_password (a password write clears that flag).
// 4. Return the password once. It is never stored by us or logged. Errors are generic.
import { createClient } from "@supabase/supabase-js";
import {
  authorizeAdmin,
  CREATE_USER_ERROR,
  createUserSchema,
  generateTempPassword,
} from "../_shared/create-user.ts";

const ALLOWED_ORIGINS = new Set([
  "https://miracreators.online",
  "https://www.miracreators.online",
  "http://localhost:5173",
]);
const MAX_BODY_BYTES = 4096;

function secretKey(): string {
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) {
    try {
      const parsed = JSON.parse(keys) as Record<string, string>;
      if (parsed.default) return parsed.default;
    } catch {
      // fall through to the legacy key
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

function headers(origin: string | null) {
  return {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Vary: "Origin",
    ...(origin
      ? {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
          "Access-Control-Max-Age": "86400",
        }
      : {}),
  };
}

const fail = (status: number, origin: string | null) =>
  new Response(JSON.stringify({ ok: false, error: CREATE_USER_ERROR }), {
    status,
    headers: headers(origin),
  });

Deno.serve(async (req) => {
  const raw = req.headers.get("origin");
  const origin = raw && ALLOWED_ORIGINS.has(raw) ? raw : null;
  if (raw && !origin) return fail(403, null);
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: headers(origin) });
  if (req.method !== "POST") return fail(405, origin);

  const adminId = await authorizeAdmin(req.headers.get("authorization"), {
    userIdFromToken: async (token) => (await db.auth.getUser(token)).data.user?.id ?? null,
    profile: async (id) =>
      (await db.from("profiles").select("role, status").eq("id", id).maybeSingle()).data,
  });
  if (!adminId) return fail(401, origin);

  if (Number(req.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) return fail(413, origin);
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return fail(413, origin);
    body = JSON.parse(text);
  } catch {
    return fail(400, origin);
  }
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) return fail(400, origin);
  const input = parsed.data;

  // The target must exist (and a creator must not have a login yet) before any user is created.
  if (input.role === "brand") {
    const { data } = await db.from("brands").select("id").eq("id", input.brand_id).maybeSingle();
    if (!data) return fail(400, origin);
  } else {
    const { data } = await db
      .from("creators")
      .select("id, user_id")
      .eq("id", input.creator_id)
      .maybeSingle();
    if (!data || data.user_id) return fail(400, origin);
  }

  const password = generateTempPassword();
  const created = await db.auth.admin.createUser({
    email: input.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: input.full_name, role: input.role },
  });
  const userId = created.data.user?.id;
  if (created.error || !userId) return fail(400, origin);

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
    return fail(500, origin);
  }

  return new Response(JSON.stringify({ ok: true, user_id: userId, password }), {
    status: 200,
    headers: headers(origin),
  });
});
