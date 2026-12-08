import type { Session } from "@supabase/supabase-js";
import { createContext } from "react";

/** `undefined` while the saved session is still being read, `null` when signed out. */
export const SessionContext = createContext<Session | null | undefined>(undefined);
