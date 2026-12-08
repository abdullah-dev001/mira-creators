import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("h-4 animate-pulse rounded-sm bg-inset motion-reduce:animate-none", className)}
    />
  );
}
