import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const variants = {
  /** website */
  brand: "hover-lift rounded-xl border border-line bg-white p-[22px]",
  /** logged-in area */
  surface: "rounded-xl border border-border bg-surface p-[18px] text-text",
};

type Props = HTMLAttributes<HTMLDivElement> & { variant?: keyof typeof variants };

export function Card({ variant = "brand", className, ...props }: Props) {
  return <div className={cn(variants[variant], className)} {...props} />;
}
