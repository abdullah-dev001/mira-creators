import { Outlet } from "react-router";
import { PwaUpdater } from "@/features/pwa/components/PwaUpdater";
import { SessionProvider } from "@/features/auth/components/SessionProvider";
import { Providers } from "./providers";

export { ErrorBoundary } from "@/components/layout/RouteError";

/** Lazy layout route for everything that needs Supabase: auth pages and the logged-in area. */
export function Component() {
  return (
    <Providers>
      <SessionProvider>
        <meta name="robots" content="noindex" />
        <Outlet />
        <PwaUpdater />
      </SessionProvider>
    </Providers>
  );
}
