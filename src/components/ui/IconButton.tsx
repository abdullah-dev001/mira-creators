import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { "aria-label": string };

/** Square icon-only button: 44px on phones, 40px from 640px. */
export function IconButton({ className, type = "button", ...props }: Props) {
  return (
    <button
      type={type}
      className={cn(
        "inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-md text-muted transition hover:bg-inset hover:text-text disabled:cursor-not-allowed disabled:opacity-50 sm:size-10",
        className,
      )}
      {...props}
    />
  );
}
