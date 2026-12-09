import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import { useMyPayouts } from "../api";
import { methodLabel, pkr } from "../format";
import { PayoutBadge, ProofLink } from "./parts";

/** Creator → Payments: own payouts only (my_payouts_page). Never invoices or the Mira fee. */
export function CreatorPayoutsCard() {
  const payouts = useMyPayouts();
  const rows = flatRows(payouts.data);
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">Payouts</h2>
      {payouts.isPending ? (
        <Skeleton className="h-24" />
      ) : payouts.isError ? (
        <EmptyState
          title="Could not load payouts."
          action={
            <Button variant="outline" size="sm" onClick={() => payouts.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Your payouts will show here once your posts are live."
        />
      ) : (
        <ul className="divide-y divide-border text-sm">
          {rows.map((p) => (
            <li key={p.id} className="space-y-1 py-3">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {p.project_title ?? "Payout"}
                  </span>
                  {p.brand_name && <span className="block text-xs text-muted">{p.brand_name}</span>}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{pkr(p.amount)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <PayoutBadge status={p.status} />
                <span className="text-xs text-muted">
                  {p.status === "paid" && p.paid_at
                    ? `Paid ${formatDate(p.paid_at)} · ${methodLabel(p.method)}`
                    : p.due_date && p.status !== "cancelled"
                      ? `Expected by ${formatDate(p.due_date)}`
                      : null}
                </span>
                <ProofLink path={p.proof_path} />
              </div>
            </li>
          ))}
          <li>
            <LoadMore {...payouts} />
          </li>
        </ul>
      )}
    </Card>
  );
}
