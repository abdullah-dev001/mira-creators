import { Activity } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { Skeleton } from "@/components/ui/Skeleton";
import { flatRows } from "@/lib/pagination";
import { useProjectActivity } from "../api";
import { activityText } from "../format";

/** Project timeline. What each role sees is decided by project_activity_page() in the DB. */
export function ActivityTimeline({ projectId }: { projectId: string }) {
  const activity = useProjectActivity(projectId);
  const rows = flatRows(activity.data);

  return (
    <Card variant="surface">
      {activity.isPending ? (
        <div role="status" aria-label="Loading activity" className="space-y-3 p-4">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : activity.isError ? (
        <EmptyState
          title="Activity could not be loaded."
          action={
            <Button variant="outline" size="sm" onClick={() => activity.refetch()}>
              Try again
            </Button>
          }
        />
      ) : !rows.length ? (
        <EmptyState icon={Activity} title="No activity yet." />
      ) : (
        <>
          <ol className="divide-y divide-border">
            {rows.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-2 shrink-0 rounded-full bg-accent"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{activityText(a.action, a.meta)}</p>
                  <p className="text-xs text-muted">
                    {a.actor_label && <>{a.actor_label} · </>}
                    <DateText value={a.created_at} relative />
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <LoadMore
            hasNextPage={activity.hasNextPage}
            isFetchingNextPage={activity.isFetchingNextPage}
            fetchNextPage={activity.fetchNextPage}
          />
        </>
      )}
    </Card>
  );
}
