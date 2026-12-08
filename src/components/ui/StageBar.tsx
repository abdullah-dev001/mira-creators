import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { statusLabel } from "./status";

type Props = {
  stages: readonly string[];
  current: string;
  /** Makes each stage a button (admin moves the project). Read-only when left out. */
  onSelect?: (stage: string) => void;
  disabled?: boolean;
};

/** Done = filled with a tick, current = accent, next = outlined. */
export function StageBar({ stages, current, onSelect, disabled }: Props) {
  const at = stages.indexOf(current);
  return (
    // tabIndex lets keyboard users scroll the row on narrow screens
    <ol
      tabIndex={onSelect ? undefined : 0}
      aria-label="Project stages"
      className="flex gap-1.5 overflow-x-auto p-1"
    >
      {stages.map((stage, i) => {
        const classes = cn(
          "inline-flex items-center gap-1 rounded-md border px-3 text-xs font-bold whitespace-nowrap",
          onSelect ? "min-h-11 sm:min-h-8" : "py-1.5",
          i < at && "border-border bg-inset text-muted",
          i === at && "border-primary bg-primary text-primary-fg",
          i > at && "border-border text-text",
        );
        const label = (
          <>
            {i < at && <Check aria-hidden="true" className="size-3.5" />}
            {statusLabel(stage)}
            {i < at && <span className="sr-only"> (done)</span>}
          </>
        );
        return (
          <li key={stage} aria-current={i === at ? "step" : undefined}>
            {onSelect ? (
              <button
                type="button"
                disabled={disabled || i === at}
                onClick={() => onSelect(stage)}
                className={cn(
                  classes,
                  "cursor-pointer hover:border-accent disabled:cursor-default disabled:hover:border-primary",
                )}
              >
                {label}
              </button>
            ) : (
              <span className={classes}>{label}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
