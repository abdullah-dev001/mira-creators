import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Chip({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full bg-blush px-3.5 py-[7px] text-[13px] font-semibold text-aubergine",
        className,
      )}
      {...props}
    />
  );
}

const tones = {
  default: "bg-chip text-chip-fg",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-danger/15 text-danger",
  muted: "bg-inset text-muted",
};

export type BadgeTone = keyof typeof tones;

/** The app version of Chip: smaller and theme-aware. */
export function Badge({
  tone = "default",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <Chip
      className={cn("px-[9px] py-0.5 text-xs font-bold whitespace-nowrap", tones[tone], className)}
      {...props}
    />
  );
}
