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
