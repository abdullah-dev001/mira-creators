import { cn } from "@/lib/cn";

type Props = { value: number; label: string; className?: string };

/** value is 0–100 */
export function Progress({ value, label, className }: Props) {
  const percent = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-[5px] overflow-hidden rounded-full bg-track", className)}
    >
      <div className="h-full rounded-full bg-fill" style={{ width: `${percent}%` }} />
    </div>
  );
}
