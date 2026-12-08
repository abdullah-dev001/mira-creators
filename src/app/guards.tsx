import { Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { useMe, useSession } from "@/features/auth/api";
import {
  AccountErrorScreen,
  LoadingScreen,
  SuspendedScreen,
} from "@/features/auth/components/screens";
import { accountPath, homeFor, safeNext, type Role } from "@/features/auth/redirect";

// These guards only steer the UI. The data itself is protected by RLS.

export function RequireAuth() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (session === undefined) return <LoadingScreen />;
  if (!session) {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <Outlet />;
}

export function RedirectIfAuthed() {
  const session = useSession();
  const [params] = useSearchParams();
  if (session === undefined) return <LoadingScreen />;
  if (session) return <Navigate to={safeNext(params.get("next"))} replace />;
  return <Outlet />;
}

/** Active accounts only: also handles suspended, pending and temporary-password accounts. */
export function RequireActive() {
  const me = useMe();
  if (me.isPending) return <LoadingScreen />;
  if (!me.data) return <AccountErrorScreen onRetry={() => me.refetch()} />;

  const path = accountPath(me.data);
  if (path === "suspended") return <SuspendedScreen />;
  if (path !== homeFor(me.data.role)) return <Navigate to={path} replace />;
  return <Outlet />;
}

/** Use inside RequireActive. A wrong role goes to its own home. */
function RequireRole({ roles }: { roles: Role[] }) {
  const { data: me } = useMe();
  if (!me) return <LoadingScreen />;
  if (!roles.includes(me.role)) return <Navigate to={homeFor(me.role)} replace />;
  return <Outlet />;
}

export const RequireAdmin = () => <RequireRole roles={["admin"]} />;
export const RequireBrand = () => <RequireRole roles={["brand"]} />;
export const RequireCreator = () => <RequireRole roles={["creator"]} />;

/** /app and unknown /app/* paths. */
export function HomeRedirect() {
  const { data: me } = useMe();
  return me ? <Navigate to={homeFor(me.role)} replace /> : <LoadingScreen />;
}
