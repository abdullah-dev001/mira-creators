import { Activity, ChevronRight, Folder, Wallet } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StageBar } from "@/components/ui/StageBar";
import { MessageButton } from "@/features/messages/components/MessageButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import { CreatorsTab } from "@/features/campaigns/components/CreatorsTab";
import { ReportsTab } from "@/features/reports/components/ReportsTab";
import { formatDate } from "@/lib/format";
import { useProject, useProjectStages, useUpdateProject, type ProjectRow } from "../api";
import { platformLabel, serviceName } from "../format";
import { DeliverablesTab } from "./DeliverablesTab";
import { FilesTab } from "./FilesTab";
import { OverviewTab } from "./OverviewTab";

export function AdminProjectPage() {
  const { id = "" } = useParams();
  const project = useProject(id);
  if (project.isPending) {
    return (
      <div role="status" aria-label="Loading project" className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-11" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (project.isError || !project.data) {
    return (
      <Card variant="surface">
        <EmptyState
          icon={Folder}
          title={project.isError ? "Could not load this project." : "Project not found."}
          action={
            project.isError ? (
              <Button variant="outline" size="sm" onClick={() => project.refetch()}>
                Try again
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }
  return <ProjectView key={project.data.id} project={project.data} />;
}

function ProjectView({ project }: { project: ProjectRow }) {
  const hasCreators = project.service_key === "influencer" || project.service_key === "ugc";
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? (hasCreators ? "creators" : "overview");
  const setTab = (value: string) => setParams({ tab: value }, { replace: true });
  const brief = (project.brief ?? {}) as { platforms?: string[] };
  const platforms = (brief.platforms ?? []).map((p) => platformLabel(p)).join(" + ");
  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
        <Link to="/app/admin/projects" className="hover:text-text hover:underline">
          Campaigns
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span className="truncate font-semibold text-text"># {project.slug}</span>
      </nav>

      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-h3 break-words sm:text-h2">{project.title}</h1>
          <p className="text-sm text-muted">
            {[project.brands?.name, serviceName(project.service_key), platforms || null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={project.status} />
          {!project.visible_to_brand && <Badge tone="muted">Hidden from brand</Badge>}
          {project.start_date && <Badge>Starts {formatDate(project.start_date)}</Badge>}
          {project.due_date && <Badge>Due {formatDate(project.due_date)}</Badge>}
          <MessageButton brandId={project.brand_id} projectId={project.id} label="Message brand" />
        </div>
      </header>

      <StageControl project={project} />

      <Tabs
        label="Project sections"
        value={tab}
        onValueChange={setTab}
        tabs={[
          ...(hasCreators
            ? [{ value: "creators", label: "Creators", content: <CreatorsTab project={project} /> }]
            : []),
          { value: "overview", label: "Overview", content: <OverviewTab project={project} /> },
          {
            value: "deliverables",
            label: "Deliverables",
            content: <DeliverablesTab project={project} />,
          },
          { value: "files", label: "Files", content: <FilesTab projectId={project.id} /> },
          { value: "reports", label: "Reports", content: <ReportsTab project={project} /> },
          {
            value: "activity",
            label: "Activity",
            content: (
              <Card variant="surface">
                <EmptyState icon={Activity} title="Activity arrives with notifications (P13)." />
              </Card>
            ),
          },
          {
            value: "money",
            label: "Money",
            content: (
              <Card variant="surface">
                <EmptyState icon={Wallet} title="Invoices and payouts arrive in P12." />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}

/** Click a stage → confirm → move. The database logs every change. */
function StageControl({ project }: { project: ProjectRow }) {
  const stages = useProjectStages(project.service_key);
  const update = useUpdateProject(project.id);
  const toast = useToast();
  const [target, setTarget] = useState<string | null>(null);
  if (stages.isPending) return <Skeleton className="h-11" />;
  if (stages.isError) return <p className="text-sm text-danger">Could not load the stages.</p>;
  return (
    <>
      <StageBar
        stages={stages.data}
        current={project.stage}
        onSelect={setTarget}
        disabled={update.isPending}
      />
      <Dialog
        title="Move stage?"
        description={
          target
            ? `${statusLabel(project.stage)} → ${statusLabel(target)}. The brand sees the new stage.`
            : undefined
        }
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
      >
        <div className="flex gap-3">
          <Button variant="outline" fullWidth onClick={() => setTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="solid"
            fullWidth
            loading={update.isPending}
            onClick={() =>
              target &&
              update.mutate(
                { stage: target },
                {
                  onSuccess: () => {
                    toast(`Moved to ${statusLabel(target)}`, "success");
                    setTarget(null);
                  },
                  onError: () => toast("Could not move the stage. Try again.", "danger"),
                },
              )
            }
          >
            Move
          </Button>
        </div>
      </Dialog>
    </>
  );
}
