import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("hover-lift rounded-xl border border-line bg-white p-[22px]", className)}
      {...props}
    />
  );
}
