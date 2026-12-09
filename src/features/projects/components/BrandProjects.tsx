import { ChevronRight, Folder, Library, ListChecks, Users } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { Link, useParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { Progress } from "@/components/ui/Progress";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StageBar } from "@/components/ui/StageBar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { useBrandShortlist } from "@/features/campaigns/api";
import { PLATFORMS } from "@/features/creators/api";
import { ActivityTimeline } from "@/features/notifications/components/ActivityTimeline";
import { flatRows } from "@/lib/pagination";
import {
  DELIVERABLE_KINDS,
  stageProgress,
  useBrandDeliverables,
  useBrandReviewCounts,
  useProject,
  useProjects,
  useProjectStages,
  useStageMap,
  type BrandDeliverable,
  type DeliverableStatus,
} from "../api";
import { kindLabel, platformLabel, serviceName } from "../format";
import { BrandReviewCard } from "./BrandReviewCard";
import { FilePreview } from "./FilePreview";
import { BriefCard } from "./OverviewTab";

const ALL = { services: "all", brandId: "all", status: "all", stage: "all" } as const;

function Retry({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <Card variant="surface">
      <EmptyState
        title={title}
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </Card>
  );
}

/** Brand: every visible project of their brand (RLS does the filtering). */
export function BrandProjectsList() {
  const projects = useProjects(ALL);
  const rows = flatRows(projects.data);
  const stageMap = useStageMap(rows.map((p) => p.service_key));
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Campaigns</h1>
      {projects.isPending ? (
        <div role="status" aria-label="Loading campaigns" className="grid gap-3 md:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : projects.isError ? (
        <Retry title="Could not load your campaigns." onRetry={() => projects.refetch()} />
      ) : rows.length === 0 ? (
        <Card variant="surface">
          <EmptyState icon={Folder} title="No campaigns or projects yet." />
        </Card>
      ) : (
        <>
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((p) => (
            <li key={p.id}>
              <Link to={`/app/brand/campaigns/${p.id}`} className="block">
                <Card variant="surface" className="space-y-3 hover:border-accent">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{p.title}</p>
                      <p className="text-sm text-muted">{serviceName(p.service_key)}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted">
                      <span>{statusLabel(p.stage)}</span>
                      {p.due_date && (
                        <span>
                          Due <DateText value={p.due_date} />
                        </span>
                      )}
                    </div>
                    <Progress
                      value={stageProgress(stageMap[p.service_key], p.stage)}
                      label={`${p.title} progress`}
                    />
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
        <LoadMore {...projects} />
        </>
      )}
    </>
  );
}

/** Brand: one project, read-only stage bar and the deliverables sent for review. */
export function BrandProjectPage() {
  const { id = "" } = useParams();
  const project = useProject(id);
  const stages = useProjectStages(project.data?.service_key);
  const deliverables = useBrandDeliverables({ project: id });
  const items = flatRows(deliverables.data);

  if (project.isPending) {
    return (
      <div role="status" aria-label="Loading campaign" className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-11" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (project.isError) return <Retry title="Could not load this campaign." onRetry={() => project.refetch()} />;
  if (!project.data) {
    return (
      <Card variant="surface">
        <EmptyState icon={Folder} title="Campaign not found." />
      </Card>
    );
  }
  const p = project.data;
  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/app/brand/campaigns" className="hover:text-text hover:underline">
          Campaigns
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span className="truncate font-semibold text-text"># {p.slug}</span>
      </nav>
      <header className="space-y-1">
        <h1 className="text-h3 break-words sm:text-h2">{p.title}</h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {serviceName(p.service_key)}
          <StatusBadge status={p.status} />
        </p>
      </header>
      {stages.data && <StageBar stages={stages.data} current={p.stage} />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-labelledby="deliverables-h" className="space-y-3">
          <h2 id="deliverables-h" className="font-sans text-base font-bold tracking-body">
            Content for review
          </h2>
          {deliverables.isPending ? (
            <Skeleton className="h-48" />
          ) : deliverables.isError ? (
            <Retry title="Could not load content." onRetry={() => deliverables.refetch()} />
          ) : items.length === 0 ? (
            <Card variant="surface">
              <EmptyState icon={ListChecks} title="Nothing to review yet." />
            </Card>
          ) : (
            <>
              <ul className="space-y-3">
                {items.map((d) => (
                  <li key={d.id}>
                    <BrandReviewCard deliverable={d} />
                  </li>
                ))}
              </ul>
              <LoadMore {...deliverables} />
            </>
          )}
        </section>
        <div className="space-y-4">
          {(p.service_key === "influencer" || p.service_key === "ugc") && (
            <ProjectCreators projectId={id} />
          )}
          <BriefCard project={p} />
          <section aria-labelledby="activity-h" className="space-y-3">
            <h2 id="activity-h" className="font-sans text-base font-bold tracking-body">
              Activity
            </h2>
            <ActivityTimeline projectId={id} />
          </section>
        </div>
      </div>
    </div>
  );
}

/** Everything a brand sees except suggested / passed / declined / dropped. */
const CREATOR_STATUS_SHOWN = [
  "shortlisted",
  "brand_approved",
  "invited",
  "accepted",
  "contracted",
  "drafting",
  "draft_submitted",
  "changes_requested",
  "draft_approved",
  "posted",
  "reported",
  "paid",
] as const;

/** Creators on this project, by code only (brand_shortlist never returns names or handles). */
function ProjectCreators({ projectId }: { projectId: string }) {
  const shortlist = useBrandShortlist(projectId, [...CREATOR_STATUS_SHOWN]);
  const rows = flatRows(shortlist.data);
  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-sans text-base font-bold tracking-body">Creators</h2>
        <Link
          to={`/app/brand/approvals?tab=creators&project=${projectId}`}
          className="text-sm font-semibold text-accent"
        >
          Shortlist
        </Link>
      </div>
      {shortlist.isPending ? (
        <Skeleton className="h-20" />
      ) : shortlist.isError ? (
        <EmptyState
          title="Could not load creators."
          action={
            <Button variant="outline" size="sm" onClick={() => shortlist.refetch()}>
              Try again
            </Button>
          }
        />
      ) : rows.length === 0 ? (
        <EmptyState icon={Users} title="Mira will add creators here." />
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((c) => (
            <li key={c.cc_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block font-semibold">Creator {c.code}</span>
                <span className="block truncate text-muted">
                  {[c.city, c.deliverables_summary].filter(Boolean).join(" · ")}
                </span>
              </span>
              <StatusBadge status={c.status} />
            </li>
          ))}
          <li>
            <LoadMore {...shortlist} />
          </li>
        </ul>
      )}
    </Card>
  );
}

const LIBRARY: DeliverableStatus[] = ["approved_brand", "published"];

/** Brand: approved and published content, filters, downloads of finals, live post links. */
export function ContentLibrary() {
  const [filters, setFilters] = useState({ project: "", platform: "", kind: "" });
  const all = useBrandDeliverables({ statuses: LIBRARY, ...filters });
  const counts = useBrandReviewCounts();
  const items = flatRows(all.data);
  const projects = (counts.data ?? []).filter((p) => p.approved > 0);
  const hasLibrary = projects.length > 0;
  const filtered = Boolean(filters.project || filters.platform || filters.kind);
  const set = (key: keyof typeof filters) => (e: ChangeEvent<HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Content library</h1>
      {(hasLibrary || filtered) && (
        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3 lg:max-w-3xl">
          <Select aria-label="Project" value={filters.project} onChange={set("project")}>
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.project_id} value={p.project_id}>
                {p.project_title}
              </option>
            ))}
          </Select>
          <Select aria-label="Platform" value={filters.platform} onChange={set("platform")}>
            <option value="">All platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {platformLabel(p)}
              </option>
            ))}
          </Select>
          <Select aria-label="Type" value={filters.kind} onChange={set("kind")}>
            <option value="">All types</option>
            {DELIVERABLE_KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(k)}
              </option>
            ))}
          </Select>
        </div>
      )}
      {all.isPending ? (
        <div role="status" aria-label="Loading content" className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      ) : all.isError ? (
        <Retry title="Could not load your content." onRetry={() => all.refetch()} />
      ) : items.length === 0 ? (
        <Card variant="surface">
          <EmptyState
            icon={Library}
            title={
              filtered ? "Nothing matches these filters." : "Approved content will show here."
            }
          />
        </Card>
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((d) => (
              <li key={d.id}>
                <LibraryCard d={d} />
              </li>
            ))}
          </ul>
          <LoadMore {...all} />
        </>
      )}
    </>
  );
}

function LibraryCard({ d }: { d: BrandDeliverable }) {
  const finals = d.files.filter((f) => f.kind === "final");
  const shown = finals.length ? finals.slice(0, 1) : d.files.slice(0, 1);
  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{d.title}</p>
          <p className="truncate text-xs text-muted">
            {[d.project_title, kindLabel(d.kind), platformLabel(d.platform)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <StatusBadge status={d.status as DeliverableStatus} />
      </div>
      {shown.map((f) => (
        <FilePreview key={f.id} file={f} download={f.kind === "final"} brand />
      ))}
      {d.published_url && /^https:\/\//.test(d.published_url) && (
        <a
          href={d.published_url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-sm font-semibold text-accent underline underline-offset-2"
        >
          View the live post
        </a>
      )}
    </Card>
  );
}
