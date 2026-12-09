import { Folder, X } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { Progress } from "@/components/ui/Progress";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { BrandPicker } from "@/features/brands/components/BrandPicker";
import { StatusFilter } from "@/features/leads/components/parts";
import type { ServiceKey } from "@/features/services/api";
import {
  PROJECT_STATUSES,
  stageProgress,
  useProjects,
  useProjectStages,
  useStageMap,
  type ProjectRow,
  type ProjectStatus,
} from "../api";
import { serviceName } from "../format";
import { NewProjectDialog } from "./NewProjectDialog";

type Props = {
  /** Services this page lists; the service filter offers only these. */
  services: ServiceKey[];
  newLabel?: string;
};

/** Admin list of projects with filters. Progress = current stage / number of stages. */
export function ProjectsPanel({ services, newLabel = "New project" }: Props) {
  const [service, setService] = useState<ServiceKey | "all">(
    services.length === 1 ? services[0] : "all",
  );
  const [brandId, setBrandId] = useState("all");
  const [status, setStatus] = useState<ProjectStatus | "all">("all");
  const [stage, setStage] = useState("all");
  const [params, setParams] = useSearchParams();
  const overdue = params.get("overdue") === "1";
  const stagesOfService = useProjectStages(service === "all" ? undefined : service);
  const projects = useProjects({
    services: service === "all" ? services : [service],
    brandId,
    status,
    stage: service === "all" ? "all" : stage,
    overdue,
  });
  const rows = flatRows(projects.data);
  const stageMap = useStageMap(rows.map((p) => p.service_key));
  const filtered = brandId !== "all" || status !== "all" || stage !== "all" || overdue;

  const columns: Column<ProjectRow>[] = [
    {
      header: "Project",
      cell: (p) => (
        <Link
          to={`/app/admin/projects/${p.id}`}
          className="flex min-h-11 flex-col justify-center sm:min-h-0"
        >
          <span className="font-semibold text-text hover:underline">{p.title}</span>
          <span className="text-xs text-muted"># {p.slug}</span>
        </Link>
      ),
    },
    { header: "Brand", cell: (p) => p.brands?.name ?? "—" },
    { header: "Service", cell: (p) => serviceName(p.service_key), className: "whitespace-nowrap" },
    {
      header: "Stage",
      cell: (p) => (
        <div className="w-full min-w-28 space-y-1 sm:w-36">
          <span className="text-xs font-semibold">{statusLabel(p.stage)}</span>
          <Progress
            value={stageProgress(stageMap[p.service_key], p.stage)}
            label={`${p.title} progress`}
          />
        </div>
      ),
    },
    { header: "Due", cell: (p) => (p.due_date ? <DateText value={p.due_date} /> : "—") },
    { header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {services.length > 1 && (
          <FilterSelect
            label="Service"
            value={service}
            onChange={(v) => {
              setService(v as ServiceKey | "all");
              setStage("all");
            }}
            options={services.map((s) => [s, serviceName(s)])}
          />
        )}
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="w-14 shrink-0 sm:w-auto">Brand</span>
          <BrandPicker
            aria-label="Brand"
            className="flex-1 sm:w-56 sm:flex-none"
            emptyLabel="All brands"
            value={brandId === "all" ? "" : brandId}
            onChange={(id) => setBrandId(id || "all")}
          />
        </div>
        <StatusFilter
          label="Status"
          statuses={[...PROJECT_STATUSES]}
          value={status}
          onChange={setStatus}
        />
        {service !== "all" && (
          <FilterSelect
            label="Stage"
            value={stage}
            onChange={setStage}
            options={(stagesOfService.data ?? []).map((s) => [s, statusLabel(s)])}
          />
        )}
        {overdue && (
          <button
            type="button"
            onClick={() => setParams({}, { replace: true })}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 self-start rounded-full bg-chip px-4 text-sm font-semibold text-chip-fg sm:min-h-9"
          >
            Late deliverables only
            <X aria-label="Show all projects" className="size-4" />
          </button>
        )}
        <div className="sm:ml-auto">
          <NewProjectDialog services={services} label={newLabel} />
        </div>
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Projects"
          rows={rows}
          columns={columns}
          rowKey={(p) => p.id}
          isLoading={projects.isPending}
          isError={projects.isError}
          onRetry={() => projects.refetch()}
          footer={<LoadMore {...projects} />}
          empty={
            <EmptyState
              icon={Folder}
              title={filtered ? "No projects match." : "No projects yet."}
            />
          }
        />
      </Card>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="w-14 shrink-0 sm:w-auto">{label}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value)} className="sm:w-48">
        <option value="all">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
    </label>
  );
}
