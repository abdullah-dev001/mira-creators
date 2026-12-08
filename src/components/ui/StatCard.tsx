import type { ReactNode } from "react";
import { Card } from "./Card";

type Props = { label: string; value: ReactNode; sub?: ReactNode };

export function StatCard({ label, value, sub }: Props) {
  return (
    <Card variant="surface">
      <p className="text-[13px] leading-[18px] text-muted">{label}</p>
      <p className="mt-2.5 font-serif text-[26px] leading-[1.15] sm:text-[32px]">{value}</p>
      {sub && <p className="mt-1 text-[13px] text-muted">{sub}</p>}
    </Card>
  );
}
