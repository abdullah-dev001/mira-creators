import * as Radix from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./IconButton";

type Props = {
  title: string;
  description?: string;
  /** Element that opens the dialog. Leave out to control it with `open`. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** "drawer": full-height panel on the right from 640px (bottom sheet below, like "modal"). */
  variant?: "modal" | "drawer";
  /** Clicking outside does not close it, and it dims whatever is open underneath. */
  persistent?: boolean;
  children: ReactNode;
};

const placement = {
  modal:
    "sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[480px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl",
  drawer:
    "sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-[460px] sm:rounded-none sm:rounded-l-2xl",
};

/** Centred modal (or right drawer) from 640px, bottom sheet below. Focus trap and Escape come from Radix. */
export function Dialog({
  title,
  description,
  trigger,
  open,
  onOpenChange,
  variant = "modal",
  persistent,
  children,
}: Props) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Radix.Trigger asChild>{trigger}</Radix.Trigger>}
      <Radix.Portal>
        <Radix.Overlay className={`fixed inset-0 bg-scrim ${persistent ? "z-50" : "z-40"}`} />
        <Radix.Content
          onInteractOutside={persistent ? (e) => e.preventDefault() : undefined}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={`fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl border border-border bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-text shadow-pop sm:pb-5 ${placement[variant]}`}
        >
          <div className="flex items-start justify-between gap-3">
            <Radix.Title className="pt-2 font-sans text-[17px] font-bold tracking-body">
              {title}
            </Radix.Title>
            <Radix.Close asChild>
              <IconButton aria-label="Close">
                <X aria-hidden="true" className="size-[18px]" />
              </IconButton>
            </Radix.Close>
          </div>
          {description && (
            <Radix.Description className="mt-1 text-sm text-muted">{description}</Radix.Description>
          )}
          <div className="mt-4">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
