import { Ban, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { useToast } from "@/components/ui/toast-context";
import { useAccountStatus, useSetAccountStatus, type AccountStatus } from "../api";

/**
 * Admin: Suspend / Reactivate a login. Suspending cuts access at once, even on a phone that is
 * already logged in (every request checks the status; sessions are ended).
 */
export function AccountStatusButton({
  userId,
  who,
  status: known,
}: {
  userId: string;
  who: string;
  /** Pass it when the caller already has it (brand members list). */
  status?: AccountStatus;
}) {
  const fetched = useAccountStatus(known ? null : userId);
  const status = known ?? fetched.data;
  const set = useSetAccountStatus();
  const toast = useToast();
  if (!status || status === "pending") return null;

  if (status === "suspended") {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <Badge tone="danger">Suspended</Badge>
        <ConfirmButton
          danger={false}
          title={`Reactivate ${who}?`}
          description="They can log in and see their data again."
          confirmLabel="Reactivate"
          onConfirm={() =>
            set.mutateAsync({ userId, status: "active" }).then(() => toast("Login reactivated", "success"))
          }
          trigger={
            <Button variant="quiet" size="sm" aria-label={`Reactivate ${who}`}>
              <RotateCcw aria-hidden="true" className="size-4" />
              Reactivate
            </Button>
          }
        />
      </span>
    );
  }
  return (
    <ConfirmButton
      title={`Suspend ${who}?`}
      description="They lose access at once, also on a phone that is already logged in. You can reactivate them later."
      confirmLabel="Suspend"
      onConfirm={() =>
        set.mutateAsync({ userId, status: "suspended" }).then(() => toast("Login suspended", "success"))
      }
      trigger={
        <Button variant="quiet" size="sm" aria-label={`Suspend ${who}`}>
          <Ban aria-hidden="true" className="size-4" />
          Suspend
        </Button>
      }
    />
  );
}
