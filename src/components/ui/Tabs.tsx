import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tab = { value: string; label: string; content: ReactNode };
type Props = { label: string; tabs: Tab[]; value: string; onValueChange: (value: string) => void };

/** Scrollable pills on phones, underline tabs from 640px. Arrow keys, Home and End move. */
export function Tabs({ label, tabs, value, onValueChange }: Props) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);

  function onKeyDown(e: KeyboardEvent) {
    const at = tabs.findIndex((t) => t.value === value);
    const next = {
      ArrowRight: (at + 1) % tabs.length,
      ArrowLeft: (at - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onValueChange(tabs[next].value);
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return (
    <div>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1.5 overflow-x-auto p-1 sm:gap-5 sm:border-b sm:border-border sm:pb-0"
      >
        {tabs.map((tab) => {
          const selected = tab.value === value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              id={`${id}-tab-${tab.value}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onValueChange(tab.value)}
              className={cn(
                "h-11 shrink-0 cursor-pointer rounded-full px-4 text-sm font-semibold sm:rounded-none sm:border-b-2 sm:px-1",
                selected
                  ? "bg-chip text-chip-fg sm:border-accent sm:bg-transparent sm:text-text"
                  : "text-muted hover:text-text sm:border-transparent",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${value}`}
        tabIndex={0}
        className="pt-4"
      >
        {tabs.find((t) => t.value === value)?.content}
      </div>
    </div>
  );
}
