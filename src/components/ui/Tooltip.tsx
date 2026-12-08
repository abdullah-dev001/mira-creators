import { cloneElement, useId, useState, type ReactElement } from "react";
import { cn } from "@/lib/cn";

type Props = { text: string; children: ReactElement<{ "aria-describedby"?: string }> };

/** Shows on hover and keyboard focus; Escape hides it. Wrap one focusable element. */
export function Tooltip({ text, children }: Props) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return (
    <span
      className="group relative inline-flex"
      onKeyDown={(e) => e.key === "Escape" && setDismissed(true)}
      onPointerLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
    >
      {cloneElement(children, { "aria-describedby": id })}
      <span
        role="tooltip"
        id={id}
        className={cn(
          "invisible absolute bottom-full left-1/2 z-30 mb-1.5 w-max max-w-56 -translate-x-1/2 rounded-sm border border-border bg-inset px-2.5 py-1.5 text-xs text-text shadow-pop",
          !dismissed && "group-focus-within:visible group-hover:visible",
        )}
      >
        {text}
      </span>
    </span>
  );
}
