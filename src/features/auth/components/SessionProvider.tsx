import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { watchSession } from "../api";
import { SessionContext } from "../session-context";
import type { Session } from "@supabase/supabase-js";

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>();
  const hadSession = useRef(false);

  useEffect(
    () =>
      watchSession((next) => {
        // Covers expiry and logging out in another tab: nothing cached survives the user.
        // Only when a session ends: clearing on the first "no session" would drop queries that
        // logged-out pages (e.g. the public media kit) already started, leaving them pending.
        if (!next && hadSession.current) queryClient.clear();
        hadSession.current = Boolean(next);
        setSession(next);
      }),
    [queryClient],
  );

  return <SessionContext value={session}>{children}</SessionContext>;
}
