import * as Radix from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode };

/** Slide-in menu below 1024px. Focus trap, Escape and scroll lock come from Radix. */
export function Drawer({ open, onOpenChange, children }: Props) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 bg-scrim motion-safe:data-[state=closed]:animate-fade-out motion-safe:data-[state=open]:animate-fade-in" />
        <Radix.Content
          aria-describedby={undefined}
          // Focus the panel, not its first field: on phones that would pop up the keyboard.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          className="fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[85vw] flex-col bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-pop motion-safe:data-[state=closed]:animate-drawer-out motion-safe:data-[state=open]:animate-drawer-in"
        >
          <Radix.Title className="sr-only">Menu</Radix.Title>
          <div className="min-h-0 flex-1">{children}</div>
          <Radix.Close asChild>
            <IconButton
              aria-label="Close menu"
              className="on-dark absolute top-[env(safe-area-inset-top)] -right-12 text-sidebar-fg hover:bg-transparent hover:text-sidebar-fg"
            >
              <X aria-hidden="true" className="size-5" />
            </IconButton>
          </Radix.Close>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
