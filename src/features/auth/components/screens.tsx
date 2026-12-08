import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { AuthCard } from "./AuthCard";
import { LogoutButton } from "./LogoutButton";

export function LoadingScreen() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <Spinner />
    </main>
  );
}

export function SuspendedScreen() {
  return (
    <AuthCard
      title="Account suspended"
      intro="Your account has been suspended. Message us if you think this is a mistake."
    >
      <LogoutButton />
    </AuthCard>
  );
}

export function AccountErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <AuthCard title="Something went wrong" intro="We couldn't load your account.">
      <div className="space-y-3">
        <Button fullWidth onClick={onRetry}>
          Try again
        </Button>
        <LogoutButton />
      </div>
    </AuthCard>
  );
}
