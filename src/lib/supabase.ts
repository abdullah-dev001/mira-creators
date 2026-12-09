import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Logged-in routes only. The public website must never import this file: it has to work without .env.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    "Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (see .env.example).",
  );
}

/**
 * What an email link brought in the URL, read before the client consumes it.
 * `recovery`: opened from a password-reset email. `error`: the link was expired or already used.
 */
const params = (part: "hash" | "search") =>
  new URLSearchParams(typeof window === "undefined" ? "" : window.location[part].slice(1));
const hash = params("hash");
const search = params("search");
export const authLink = {
  recovery: hash.get("type") === "recovery",
  error: [hash, search].some((p) => p.has("error") || p.has("error_code")),
};

// Implicit flow: reset and confirm links also work when opened on another device or browser.
export const supabase = createClient<Database>(url, key, { auth: { flowType: "implicit" } });
