import { cn } from "@/lib/cn";
import { statusLabel } from "./status";

type Props = { stages: readonly string[]; current: string };

/** Done = filled, current = outlined accent, next = muted. */
export function StageBar({ stages, current }: Props) {
  const at = stages.indexOf(current);
  return (
    // tabIndex lets keyboard users scroll the row on narrow screens
    <ol tabIndex={0} aria-label="Project stages" className="flex gap-1.5 overflow-x-auto p-1">
      {stages.map((stage, i) => (
        <li
          key={stage}
          aria-current={i === at ? "step" : undefined}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap",
            i < at && "border-fill bg-fill text-primary-fg",
            i === at && "border-accent text-accent",
            i > at && "border-transparent bg-inset text-muted",
          )}
        >
          {statusLabel(stage)}
          {i < at && <span className="sr-only"> (done)</span>}
        </li>
      ))}
    </ol>
  );
}
