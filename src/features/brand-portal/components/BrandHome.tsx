import { ChartNoAxesColumn, CheckSquare, ChevronRight, FileText, Folder } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/Skeleton";
import { statusLabel } from "@/components/ui/status";
import { useMe } from "@/features/auth/api";
import { useShortlistProjects } from "@/features/campaigns/api";
import {
  stageProgress,
  useBrandDeliverables,
  useProjects,
  useStageMap,
} from "@/features/projects/api";
import { serviceName } from "@/features/projects/format";
import { ServicesPanel } from "@/features/services/components/BrandServices";

const ALL = { services: "all", brandId: "all", status: "all", stage: "all" } as const;
const cardTitle = "font-sans text-base font-bold tracking-body";

const today = () =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(),
  );

/** Brand home: everything comes from the brand's own rows (RLS / brand RPCs). */
export function BrandHome() {
  const me = useMe();
  const first = me.data?.full_name?.trim().split(/\s+/)[0];
  return (
    <>
      <header className="mb-5 space-y-1">
        <p className="text-sm text-muted">{today()}</p>
        <h1 className="text-h2">{first ? `Hi, ${first}.` : "Hi."}</h1>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <NeedsAction />
          <ActiveProjects />
          <div className="grid gap-4 sm:grid-cols-2">
            <Card variant="surface" className="space-y-1">
              <h2 className={cardTitle}>Latest report</h2>
              <EmptyState icon={ChartNoAxesColumn} title="Your first report will show here." />
            </Card>
            <Card variant="surface" className="space-y-1">
              <h2 className={cardTitle}>Invoices</h2>
              <EmptyState icon={FileText} title="No unpaid invoices." />
            </Card>
          </div>
        </div>
        <ServicesPanel />
      </div>
    </>
  );
}

function NeedsAction() {
  const shortlists = useShortlistProjects();
  const drafts = useBrandDeliverables(null);
  const items = [
    ...(shortlists.data ?? [])
      .filter((p) => p.pending > 0)
      .map((p) => ({
        key: `s-${p.project_id}`,
        to: `/app/brand/approvals?project=${p.project_id}`,
        title: `${p.pending} creator${p.pending === 1 ? "" : "s"} to approve`,
        sub: p.title,
      })),
    ...Object.values(
      (drafts.data ?? [])
        .filter((d) => d.status === "sent_to_brand")
        .reduce<Record<string, { title: string; n: number; id: string }>>((acc, d) => {
          acc[d.project_id] ??= { title: d.project_title, n: 0, id: d.project_id };
          acc[d.project_id].n += 1;
          return acc;
        }, {}),
    ).map((p) => ({
      key: `d-${p.id}`,
      to: `/app/brand/approvals?tab=drafts&project=${p.id}`,
      title: `${p.n} draft${p.n === 1 ? "" : "s"} to review`,
      sub: p.title,
    })),
  ];
  const loading = shortlists.isPending || drafts.isPending;
  const failed = shortlists.isError || drafts.isError;

  return (
    <Card variant="surface" className="space-y-3">
      <h2 className={cardTitle}>Needs your action</h2>
      {loading ? (
        <Skeleton className="h-20" />
      ) : failed ? (
        <EmptyState
          title="Could not load what needs your action."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                shortlists.refetch();
                drafts.refetch();
              }}
            >
              Try again
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState icon={CheckSquare} title="Nothing waiting for you. You are all caught up." />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((i) => (
            <li key={i.key}>
              <Link
                to={i.to}
                className="flex min-h-14 items-center gap-3 py-2 hover:text-accent"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-chip text-chip-fg">
                  <CheckSquare aria-hidden="true" className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{i.title}</span>
                  <span className="block truncate text-sm text-muted">{i.sub}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ActiveProjects() {
  const projects = useProjects(ALL);
  const active = (projects.data ?? []).filter((p) => p.status === "active");
  const stageMap = useStageMap(active.map((p) => p.service_key));
  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className={cardTitle}>Active projects</h2>
        <Link to="/app/brand/campaigns" className="text-sm font-semibold text-accent">
          See all
        </Link>
      </div>
      {projects.isPending ? (
        <Skeleton className="h-24" />
      ) : projects.isError ? (
        <EmptyState
          title="Could not load your projects."
          action={
            <Button variant="outline" size="sm" onClick={() => projects.refetch()}>
              Try again
            </Button>
          }
        />
      ) : active.length === 0 ? (
        <EmptyState icon={Folder} title="No active projects right now." />
      ) : (
        <ul className="divide-y divide-border">
          {active.map((p) => (
            <li key={p.id}>
              <Link to={`/app/brand/campaigns/${p.id}`} className="block space-y-2 py-3 hover:text-accent">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.title}</span>
                    <span className="block text-sm text-muted">{serviceName(p.service_key)}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{statusLabel(p.stage)}</span>
                </div>
                <Progress
                  value={stageProgress(stageMap[p.service_key], p.stage)}
                  label={`${p.title} progress`}
                />
                {p.due_date && (
                  <p className="text-xs text-muted">
                    Due <DateText value={p.due_date} />
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
