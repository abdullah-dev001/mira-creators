import { CheckSquare, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/toast-context";
import { useBrandDeliverables } from "@/features/projects/api";
import { BrandReviewCard } from "@/features/projects/components/BrandReviewCard";
import { ServicesPanel } from "@/features/services/components/BrandServices";
import { cn } from "@/lib/cn";
import {
  useBrandShortlist,
  useDecideCreator,
  useShortlistProjects,
  type Decision,
  type ShortlistCard as CardData,
} from "../api";
import { ShortlistCard } from "./ShortlistCard";

type Tab = "creators" | "drafts" | "approved";

/** Brand approvals: Creators (shortlist), Drafts (sent for review), Approved. Tab kept in the URL. */
export function ApprovalsPage() {
  const [params, setParams] = useSearchParams();
  const shortlists = useShortlistProjects();
  const deliverables = useBrandDeliverables(null);
  const tab = (["creators", "drafts", "approved"] as const).find((t) => t === params.get("tab"))
    ?? "creators";
  const rows = deliverables.data ?? [];
  const counts = {
    creators: (shortlists.data ?? []).reduce((n, p) => n + p.pending, 0),
    drafts: rows.filter((d) => d.status === "sent_to_brand").length,
    approved: rows.filter((d) => APPROVED.includes(d.status)).length,
  };
  const label = (t: Tab, name: string) => (counts[t] ? `${name} · ${counts[t]}` : name);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <Tabs
          label="Approvals"
          value={tab}
          onValueChange={(v) => setParams({ tab: v }, { replace: true })}
          tabs={[
            { value: "creators", label: label("creators", "Creators"), content: <CreatorApprovals /> },
            { value: "drafts", label: label("drafts", "Drafts"), content: <DraftApprovals mode="drafts" /> },
            {
              value: "approved",
              label: label("approved", "Approved"),
              content: <DraftApprovals mode="approved" />,
            },
          ]}
        />
      </div>
      <div className="hidden lg:block">
        <ServicesPanel />
      </div>
    </div>
  );
}

const APPROVED = ["approved_brand", "published"];

/** Drafts Mira sent for review (approve / request changes), or what was approved already. */
function DraftApprovals({ mode }: { mode: "drafts" | "approved" }) {
  const [params] = useSearchParams();
  const all = useBrandDeliverables(null);
  const project = params.get("project");
  const items = (all.data ?? []).filter(
    (d) =>
      (mode === "drafts" ? d.status === "sent_to_brand" : APPROVED.includes(d.status)) &&
      (!project || mode === "approved" || d.project_id === project),
  );
  return (
    <div className="space-y-4">
      <h1 className="text-h2">{mode === "drafts" ? "Drafts to review" : "Approved content"}</h1>
      {all.isPending ? (
        <div role="status" aria-label="Loading drafts" className="space-y-3">
          <Skeleton className="h-64" />
        </div>
      ) : all.isError ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load drafts."
            action={
              <Button variant="outline" size="sm" onClick={() => all.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : items.length === 0 ? (
        <Card variant="surface">
          <EmptyState
            icon={CheckSquare}
            title={
              mode === "drafts"
                ? "No drafts waiting. Mira sends them here when they are ready."
                : "Approved drafts will show here."
            }
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {items.map((d) => (
            <li key={d.id} className="space-y-1.5">
              <p className="text-xs font-semibold text-muted">{d.project_title}</p>
              <BrandReviewCard deliverable={d} projectId={null} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Creators tab: approve or pass on the anonymized shortlist. Grid from 640px, swipe stack below. */
function CreatorApprovals() {
  const projects = useShortlistProjects();
  const [params, setParams] = useSearchParams();
  const list = projects.data ?? [];
  const project = list.find((p) => p.project_id === params.get("project")) ?? list[0] ?? null;

  return (
    <div>
      <div className="min-w-0 space-y-4">
        {projects.isPending ? (
          <div role="status" aria-label="Loading approvals" className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-80" />
              <Skeleton className="h-80" />
            </div>
          </div>
        ) : projects.isError ? (
          <>
            <h1 className="text-h2 sm:sr-only">Approvals</h1>
            <Card variant="surface">
              <EmptyState
                title="Could not load your approvals."
                action={
                  <Button variant="outline" size="sm" onClick={() => projects.refetch()}>
                    Try again
                  </Button>
                }
              />
            </Card>
          </>
        ) : !project ? (
          <>
            <h1 className="text-h2 sm:sr-only">Approvals</h1>
            <Card variant="surface">
              <EmptyState
                icon={CheckSquare}
                title="Nothing to approve. Mira will share a shortlist here when it is ready."
              />
            </Card>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
              <p>
                <span className="hidden sm:inline">Approvals › </span>
                <span className="font-semibold text-text">{project.title}</span>
                <span className="sm:hidden"> · Shortlist</span>
                <span className="hidden font-semibold text-text sm:inline"> shortlist</span>
              </p>
              <p className="hidden sm:block">
                {project.approved} of {project.total} picked
              </p>
            </div>
            {list.length > 1 && (
              <Select
                aria-label="Campaign"
                value={project.project_id}
                onChange={(e) => setParams({ tab: "creators", project: e.target.value }, { replace: true })}
                className="sm:max-w-sm"
              >
                {list.map((p) => (
                  <option key={p.project_id} value={p.project_id}>
                    {p.title} {p.pending ? `· ${p.pending} to decide` : ""}
                  </option>
                ))}
              </Select>
            )}
            <Shortlist
              key={project.project_id}
              projectId={project.project_id}
              pending={project.pending}
            />
          </>
        )}
      </div>
    </div>
  );
}

function Shortlist({ projectId, pending }: { projectId: string; pending: number }) {
  const shortlist = useBrandShortlist(projectId);
  const decide = useDecideCreator(projectId);
  const toast = useToast();
  const onDecide = (card: CardData) => (decision: Decision) =>
    decide.mutate(
      { ccId: card.cc_id, decision },
      { onError: () => toast("Could not save your choice. Try again.", "danger") },
    );
  const cards = shortlist.data ?? [];
  const toDecide = cards.filter((c) => c.status === "shortlisted").length;

  return (
    <>
      <header className="space-y-1.5">
        <h1 className="text-h2">
          <span className="sm:hidden">
            {shortlist.isPending
              ? `${pending} creators need your yes`
              : toDecide === 0
                ? "All decided"
                : `${toDecide} creator${toDecide === 1 ? "" : "s"} need${toDecide === 1 ? "s" : ""} your yes`}
          </span>
          <span className="hidden sm:inline">Choose your creators</span>
        </h1>
        <p className="hidden max-w-2xl text-sm text-muted sm:block">
          Every creator below was checked for real engagement. Handles and contact details stay with
          Mira; you see them when posts go live.
        </p>
      </header>

      {shortlist.isPending ? (
        <div role="status" aria-label="Loading creators" className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="hidden h-80 sm:block" />
        </div>
      ) : shortlist.isError ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load the shortlist."
            action={
              <Button variant="outline" size="sm" onClick={() => shortlist.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : cards.length === 0 ? (
        <Card variant="surface">
          <EmptyState icon={CheckSquare} title="No creators on this shortlist yet." />
        </Card>
      ) : (
        <>
          <ul aria-label="Shortlist" className="hidden gap-4 sm:grid xl:grid-cols-2">
            {cards.map((card) => (
              <li key={card.cc_id}>
                <ShortlistCard card={card} layout="grid" onDecide={onDecide(card)} />
              </li>
            ))}
          </ul>
          <div className="sm:hidden">
            <Stack cards={cards} onDecide={onDecide} />
          </div>
        </>
      )}
    </>
  );
}

type Filter = "decide" | "approved" | "all";

/** Phone: one card at a time, swipe or arrows for the next. */
function Stack({
  cards,
  onDecide,
}: {
  cards: CardData[];
  onDecide: (card: CardData) => (d: Decision) => void;
}) {
  const counts = {
    decide: cards.filter((c) => c.status === "shortlisted").length,
    approved: cards.filter((c) => c.status === "brand_approved").length,
    all: cards.length,
  };
  const [filter, setFilter] = useState<Filter>(counts.decide ? "decide" : "all");
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const shown = cards.filter((c) =>
    filter === "decide"
      ? c.status === "shortlisted"
      : filter === "approved"
        ? c.status === "brand_approved"
        : true,
  );
  const at = Math.min(index, Math.max(shown.length - 1, 0));
  const card = shown[at];
  const go = (step: number) => setIndex(Math.min(Math.max(at + step, 0), shown.length - 1));

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Show" className="-mx-1 flex gap-2 overflow-x-auto px-1">
        {(
          [
            ["decide", "To decide"],
            ["approved", "Approved"],
            ["all", "All"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value);
              setIndex(0);
            }}
            className={cn(
              "min-h-11 shrink-0 cursor-pointer rounded-full border px-4 text-sm font-semibold whitespace-nowrap",
              filter === value
                ? "border-transparent bg-chip text-chip-fg"
                : "border-border text-muted",
            )}
          >
            {label} · {counts[value]}
          </button>
        ))}
      </div>

      {card ? (
        <>
          <div
            onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              const start = touchX.current;
              const end = e.changedTouches[0]?.clientX;
              touchX.current = null;
              if (start === null || end === undefined || Math.abs(end - start) < 50) return;
              go(end < start ? 1 : -1);
            }}
          >
            <ShortlistCard key={card.cc_id} card={card} layout="stack" onDecide={onDecide(card)} />
          </div>
          <div className="flex items-center justify-between">
            <IconButton aria-label="Previous creator" disabled={at === 0} onClick={() => go(-1)}>
              <ChevronLeft aria-hidden="true" className="size-5" />
            </IconButton>
            <p aria-live="polite" className="text-sm text-muted">
              {at + 1} of {shown.length}
              {shown.length > 1 ? " · swipe for next" : ""}
            </p>
            <IconButton
              aria-label="Next creator"
              disabled={at >= shown.length - 1}
              onClick={() => go(1)}
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </IconButton>
          </div>
        </>
      ) : (
        <Card variant="surface">
          <EmptyState
            icon={CheckSquare}
            title={filter === "decide" ? "You have decided on every creator." : "Nobody here yet."}
          />
        </Card>
      )}
    </div>
  );
}
