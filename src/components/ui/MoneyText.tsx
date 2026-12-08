import { formatPKR, formatPKRCompact } from "@/lib/format";

export function MoneyText({ amount, compact }: { amount: number; compact?: boolean }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {compact ? formatPKRCompact(amount) : formatPKR(amount)}
    </span>
  );
}
