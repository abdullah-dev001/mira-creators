// One handler for both public forms: CORS → size cap → honeypot → zod → Turnstile → duplicate
// check → insert with the secret key. Every failure returns a short, generic message.
import { createClient } from "@supabase/supabase-js";
import type { z } from "zod";
import {
  envelopeSchema,
  GENERIC_ERROR,
  INVALID_ERROR,
  MAX_BODY_BYTES,
  VERIFY_ERROR,
} from "./forms.ts";

const ALLOWED_ORIGINS = new Set([
  "https://miracreators.online",
  "https://www.miracreators.online",
  "http://localhost:5173",
]);
const ALLOWED_HOSTNAMES = new Set(["miracreators.online", "www.miracreators.online", "localhost"]);
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

type Row = Record<string, unknown> & { email?: string | null; phone?: string | null };

type Options<S extends z.ZodType> = {
  name: string;
  table: "leads" | "creator_applications";
  schema: S;
  toRow: (values: z.output<S>, meta: { page?: string; utm?: Record<string, string> }) => Row;
};

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...(origin ? corsHeaders(origin) : { Vary: "Origin" }),
    },
  });
}

/** Reads at most `limit` bytes; null when the body is bigger. */
async function readCapped(req: Request, limit: number): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > limit) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

async function verifyTurnstile(token: string, ip: string | null): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET");
  if (!secret) {
    console.error("TURNSTILE_SECRET is not set");
    return false;
  }
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    const out = (await res.json()) as { success?: boolean; hostname?: string };
    return out.success === true && ALLOWED_HOSTNAMES.has(out.hostname ?? "");
  } catch (err) {
    console.error("turnstile verify failed", err);
    return false;
  }
}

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

export function serveForm<S extends z.ZodType>({ name, table, schema, toRow }: Options<S>) {
  const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  Deno.serve(async (req) => {
    const origin = req.headers.get("origin");
    if (!origin || !ALLOWED_ORIGINS.has(origin)) return json({ ok: false, error: GENERIC_ERROR }, 403, null);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (req.method !== "POST") return json({ ok: false, error: GENERIC_ERROR }, 405, origin);

    const raw = await readCapped(req, MAX_BODY_BYTES);
    if (raw === null) return json({ ok: false, error: INVALID_ERROR }, 413, origin);

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ ok: false, error: INVALID_ERROR }, 400, origin);
    }

    const envelope = envelopeSchema.safeParse(body);
    if (!envelope.success) return json({ ok: false, error: INVALID_ERROR }, 400, origin);
    const { data, token, website, page, utm } = envelope.data;

    // Honeypot filled in: a bot. Pretend it worked and store nothing.
    if (website && website.trim() !== "") {
      console.log(`${name}: honeypot`);
      return json({ ok: true }, 200, origin);
    }

    const parsed = schema.safeParse(data);
    if (!parsed.success) return json({ ok: false, error: INVALID_ERROR }, 400, origin);

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    if (!(await verifyTurnstile(token, ip))) return json({ ok: false, error: VERIFY_ERROR }, 403, origin);

    const row = toRow(parsed.data, { page, utm: utm as Record<string, string> | undefined });

    // Same email or WhatsApp in the last 10 minutes: a double submit. Same answer, no new row.
    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString();
    const checks = [
      row.email ? db.from(table).select("id").eq("email", row.email).gte("created_at", since).limit(1) : null,
      row.phone ? db.from(table).select("id").eq("phone", row.phone).gte("created_at", since).limit(1) : null,
    ].filter((q) => q !== null);
    const results = await Promise.all(checks);
    if (results.some((r) => r.error)) {
      console.error(`${name}: duplicate check failed`, results.find((r) => r.error)?.error);
      return json({ ok: false, error: GENERIC_ERROR }, 500, origin);
    }
    if (results.some((r) => (r.data?.length ?? 0) > 0)) {
      console.log(`${name}: duplicate ignored`);
      return json({ ok: true }, 200, origin);
    }

    const { error } = await db.from(table).insert(row);
    if (error) {
      console.error(`${name}: insert failed`, error.code, error.message);
      return json({ ok: false, error: GENERIC_ERROR }, 500, origin);
    }
    return json({ ok: true }, 200, origin);
  });
}
