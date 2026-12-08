import { Button } from "@/components/ui/Button";
import type { Variant } from "@/components/ui/button-classes";
import { useSignOut } from "../api";

export function LogoutButton({ variant = "secondary" }: { variant?: Variant }) {
  const signOut = useSignOut();
  return (
    <Button
      variant={variant}
      fullWidth
      loading={signOut.isPending}
      onClick={() => signOut.mutate()}
    >
      Log out
    </Button>
  );
}
