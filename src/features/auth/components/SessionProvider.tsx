import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { watchSession } from "../api";
import { SessionContext } from "../session-context";
import type { Session } from "@supabase/supabase-js";

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>();

  useEffect(
    () =>
      watchSession((next) => {
        // Covers expiry and logging out in another tab: nothing cached survives the user.
        if (!next) queryClient.clear();
        setSession(next);
      }),
    [queryClient],
  );

  return <SessionContext value={session}>{children}</SessionContext>;
}
