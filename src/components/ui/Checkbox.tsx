import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Props = Omit<ComponentProps<"input">, "type"> & { label: string };

export function Checkbox({ label, className, ...props }: Props) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-text sm:min-h-9",
        className,
      )}
    >
      <input type="checkbox" className="size-[18px] accent-primary" {...props} />
      {label}
    </label>
  );
}
