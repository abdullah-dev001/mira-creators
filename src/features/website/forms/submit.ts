import { useState } from "react";
import { GENERIC_ERROR, UTM_KEYS, type Envelope } from "./shared";

export type FormFunction = "submit-lead" | "submit-creator-application";

/** Posts a form to its edge function with plain fetch: the website never loads supabase-js. */
export async function submitForm(
  fn: FormFunction,
  data: Record<string, unknown>,
  token: string,
  honeypot: string,
) {
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!base || !key) throw new Error(GENERIC_ERROR);

  const params = new URLSearchParams(window.location.search);
  const utm: Envelope["utm"] = {};
  for (const k of UTM_KEYS) {
    const v = params.get(k);
    if (v) utm[k] = v.slice(0, 100);
  }
  const envelope: Envelope = {
    data,
    token,
    website: honeypot,
    page: (window.location.pathname + window.location.search).slice(0, 300),
    utm,
  };

  let res: Response;
  try {
    res = await fetch(`${base}/functions/v1/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key },
      body: JSON.stringify(envelope),
    });
  } catch {
    throw new Error(GENERIC_ERROR);
  }
  const out = (await res.json().catch(() => null)) as { ok?: boolean; error?: unknown } | null;
  if (!res.ok || !out?.ok) {
    throw new Error(typeof out?.error === "string" ? out.error : GENERIC_ERROR);
  }
}

type State = { status: "idle" | "sending" | "sent" } | { status: "error"; message: string };

/** Sending state for one public form. */
export function useFormSubmit(fn: FormFunction) {
  const [state, setState] = useState<State>({ status: "idle" });
  async function send(data: Record<string, unknown>, token: string, honeypot: string) {
    setState({ status: "sending" });
    try {
      await submitForm(fn, data, token, honeypot);
      setState({ status: "sent" });
      return true;
    } catch (err) {
      setState({ status: "error", message: err instanceof Error ? err.message : GENERIC_ERROR });
      return false;
    }
  }
  return { state, send };
}
