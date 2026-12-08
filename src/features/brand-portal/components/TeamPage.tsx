import { Users } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDate } from "@/lib/format";
import { useBrandTeam } from "../api";

/** Brand: who has a login for this brand. Read-only in v1: Mira adds and removes members. */
export function TeamPage() {
  const team = useBrandTeam();
  const brands = [...new Set((team.data ?? []).map((m) => m.brand_name))];
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Team</h1>
      {team.isPending ? (
        <div role="status" aria-label="Loading team" className="max-w-2xl space-y-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : team.isError ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load your team."
            action={
              <Button variant="outline" size="sm" onClick={() => team.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : team.data.length === 0 ? (
        <Card variant="surface">
          <EmptyState icon={Users} title="No team members yet." />
        </Card>
      ) : (
        <div className="max-w-2xl space-y-5">
          {brands.map((brand) => (
            <section key={brand} className="space-y-2">
              {brands.length > 1 && (
                <h2 className="font-sans text-base font-bold tracking-body">{brand}</h2>
              )}
              <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
                {team.data
                  .filter((m) => m.brand_name === brand)
                  .map((m, i) => (
                    <li key={`${m.full_name}-${i}`} className="flex items-center gap-3 p-4">
                      <Avatar name={m.full_name} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">
                          {m.full_name}
                          {m.is_me && <span className="font-normal text-muted"> (you)</span>}
                        </p>
                        <p className="text-xs text-muted">Since {formatDate(m.joined_at)}</p>
                      </div>
                      <Badge tone={m.member_role === "owner" ? "default" : "muted"}>
                        {m.member_role === "owner" ? "Owner" : "Member"}
                      </Badge>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
          <p className="text-sm text-muted">
            To add or remove someone, message the Mira team with their name and email.
          </p>
        </div>
      )}
    </>
  );
}
