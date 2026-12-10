import * as Radix from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Item = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Unread count shown at the end of the row. */
  count?: number;
};
type Props = { trigger: ReactNode; items: Item[]; header?: ReactNode };

export function Dropdown({ trigger, items, header }: Props) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{trigger}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-44 rounded-lg border border-border bg-surface p-1 text-text shadow-pop"
        >
          {header && (
            <Radix.Label className="mb-1 max-w-60 border-b border-border px-3 py-2">
              {header}
            </Radix.Label>
          )}
          {items.map((item) => (
            <Radix.Item
              key={item.label}
              onSelect={item.onSelect}
              disabled={item.disabled}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-sm px-3 text-sm data-disabled:opacity-50 data-highlighted:bg-inset sm:min-h-9",
                item.danger && "text-danger",
              )}
            >
              {item.label}
              {item.count ? (
                <span className="ml-auto inline-grid h-[18px] min-w-6 place-items-center rounded-full bg-badge pr-1.5 pl-1.5 text-xs font-bold text-badge-fg">
                  <span aria-hidden="true">{item.count > 99 ? "99+" : item.count}</span>
                  <span className="sr-only">, {item.count} unread</span>
                </span>
              ) : null}
            </Radix.Item>
          ))}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
