import { cn } from "@/lib/cn";

export function CountBadge({ count, className }: { count?: number; className?: string }) {
  if (!count) return null;
  return (
    <span
      className={cn(
        "inline-grid h-[18px] min-w-6 place-items-center rounded-full bg-badge px-1.5 text-xs font-bold text-badge-fg",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
