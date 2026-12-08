import { Card } from "@/components/ui/Card";
import { MoneyText } from "@/components/ui/MoneyText";
import { Skeleton } from "@/components/ui/Skeleton";
import { useProjectInternal } from "@/features/projects/api";
import type { CampaignCreator } from "../api";
import { calcAgencyFee, COUNTS_FOR_MONEY } from "../format";

/** Creator fees and agency fee always shown separately, then what the brand pays. */
export function MoneyCard({
  projectId,
  rows,
  loading,
}: {
  projectId: string;
  rows: CampaignCreator[];
  loading: boolean;
}) {
  const internal = useProjectInternal(projectId);
  const pct = internal.data?.agency_fee_pct ?? 20;
  const min = internal.data?.agency_fee_min ?? 20_000;
  const fees = rows
    .filter((r) => COUNTS_FOR_MONEY(r.status))
    .reduce((sum, r) => sum + (r.creator_fee ?? 0), 0);
  const agency = calcAgencyFee(fees, pct, min);
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">Money</h2>
      {loading || internal.isPending ? (
        <Skeleton className="h-24" />
      ) : (
        <>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Creator fees</dt>
              <dd>
                <MoneyText amount={fees} />
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Agency fee ({pct}%)</dt>
              <dd>
                <MoneyText amount={agency} />
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-border pt-2.5 font-bold">
              <dt>Brand pays</dt>
              <dd>
                <MoneyText amount={fees + agency} />
              </dd>
            </div>
          </dl>
          <p className="text-[13px] text-muted">
            Counts every creator not passed, declined or dropped
            {fees > 0 && (fees * pct) / 100 < min ? " · minimum agency fee applies" : ""}.
          </p>
          {internal.isError && (
            <p className="text-[13px] text-danger">Could not load the fee settings; showing 20%.</p>
          )}
        </>
      )}
    </Card>
  );
}
