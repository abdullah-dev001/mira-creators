import { Navigate } from "react-router";
import { useMe } from "../api";
import { AuthCard } from "../components/AuthCard";
import { LogoutButton } from "../components/LogoutButton";
import { AccountErrorScreen, LoadingScreen, SuspendedScreen } from "../components/screens";
import { accountPath } from "../redirect";

export function Component() {
  const me = useMe();
  if (me.isPending) return <LoadingScreen />;
  if (!me.data) return <AccountErrorScreen onRetry={() => me.refetch()} />;

  const path = accountPath(me.data);
  if (path === "suspended") return <SuspendedScreen />;
  if (path !== "/pending") return <Navigate to={path} replace />;

  return (
    <AuthCard
      title="Almost there"
      intro="Your account is being reviewed. We'll message you on WhatsApp/email when it's ready."
    >
      <LogoutButton />
    </AuthCard>
  );
}
