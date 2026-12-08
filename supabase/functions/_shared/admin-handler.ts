// HTTP wrapper for admin-only functions. Same checks for every one of them:
// origin allowlist, POST only, JWT verified by the gateway (verify_jwt) and again with Supabase
// Auth, caller is an active admin in public.profiles (database, not token claims), body size cap.
// Errors are generic and nothing is logged.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { authorizeAdmin } from "./create-user.ts";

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

export type Reply = (status: number, data?: Record<string, unknown>) => Response;

export function serveAdmin(
  errorMessage: string,
  handle: (body: unknown, db: SupabaseClient, reply: Reply) => Promise<Response>,
) {
  const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  Deno.serve(async (req) => {
    const raw = req.headers.get("origin");
    const origin = raw && ALLOWED_ORIGINS.has(raw) ? raw : null;
    /** 200 sends `data`; every other status sends the same generic error. */
    const reply: Reply = (status, data) =>
      new Response(
        JSON.stringify(status === 200 ? { ok: true, ...data } : { ok: false, error: errorMessage }),
        { status, headers: headers(origin) },
      );
    if (raw && !origin) return reply(403);
    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers: headers(origin) });
    if (req.method !== "POST") return reply(405);

    const adminId = await authorizeAdmin(req.headers.get("authorization"), {
      userIdFromToken: async (token) => (await db.auth.getUser(token)).data.user?.id ?? null,
      profile: async (id) =>
        (await db.from("profiles").select("role, status").eq("id", id).maybeSingle()).data,
    });
    if (!adminId) return reply(401);

    if (Number(req.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) return reply(413);
    let body: unknown;
    try {
      const text = await req.text();
      if (text.length > MAX_BODY_BYTES) return reply(413);
      body = JSON.parse(text);
    } catch {
      return reply(400);
    }
    return handle(body, db, reply);
  });
}
