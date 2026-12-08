import { KeyRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FieldError } from "@/components/ui/Field";
import { RESET_PASSWORD_ERROR } from "../../../../supabase/functions/_shared/reset-password";
import { useResetPassword } from "../api";

/** Confirm, then a new temp password is shown once in TempPasswordDialog. */
export function ResetPasswordButton({ userId, who }: { userId: string; who: string }) {
  const [open, setOpen] = useState(false);
  const reset = useResetPassword();
  return (
    <Dialog
      title="Reset password?"
      description={`${who} can no longer log in with the old password. You get a temporary one to send them.`}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset.reset();
      }}
      trigger={
        <Button variant="quiet" size="sm" aria-label={`Reset password for ${who}`}>
          <KeyRound aria-hidden="true" className="size-4" />
          Reset password
        </Button>
      }
    >
      <div className="space-y-3">
        {reset.isError && <FieldError>{RESET_PASSWORD_ERROR}</FieldError>}
        <div className="flex gap-3">
          <Button variant="outline" fullWidth onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="solid"
            fullWidth
            loading={reset.isPending}
            onClick={() => reset.mutate(userId, { onSuccess: () => setOpen(false) })}
          >
            Reset
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
