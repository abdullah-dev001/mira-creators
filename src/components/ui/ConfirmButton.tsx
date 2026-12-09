import { useState, type ReactElement } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { FieldError } from "./Field";

type Props = {
  /** The button that opens the confirm (a <Button> / <IconButton>). */
  trigger: ReactElement;
  title: string;
  description: string;
  confirmLabel: string;
  /** Red confirm button for destructive actions (default). */
  danger?: boolean;
  /** Runs on confirm. The dialog closes only if it succeeds; a thrown error is shown in it. */
  onConfirm: () => Promise<unknown>;
  errorText?: string;
};

/** "Are you sure?" for actions that delete, cancel or cut access. */
export function ConfirmButton({
  trigger,
  title,
  description,
  confirmLabel,
  danger = true,
  onConfirm,
  errorText = "That did not work. Try again.",
}: Props) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <Dialog
      title={title}
      description={description}
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setFailed(false);
      }}
      trigger={trigger}
    >
      <div className="mt-4 space-y-3">
        {failed && <FieldError>{errorText}</FieldError>}
        <div className="flex gap-3">
          <Button variant="outline" fullWidth onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "solid"}
            fullWidth
            loading={pending}
            onClick={async () => {
              setPending(true);
              setFailed(false);
              try {
                await onConfirm();
                setOpen(false);
              } catch {
                setFailed(true);
              } finally {
                setPending(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
