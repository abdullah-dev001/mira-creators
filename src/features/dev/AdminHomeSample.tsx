import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { MoneyText } from "@/components/ui/MoneyText";
import { Progress } from "@/components/ui/Progress";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatCard } from "@/components/ui/StatCard";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/cn";

// Sample data copied from design/screens/desktop/admin-home-*.png.
type Project = {
  name: string;
  brand: string;
  type: string;
  stage: string;
  done: number;
  due: string;
};

const projects: Project[] = [
  {
    name: "Summer Lawn Launch",
    brand: "Noor Lawn",
    type: "Influencer",
    stage: "Drafts · 6 of 8",
    done: 62,
    due: "14 Dec",
  },
  {
    name: "Glow Serum Seeding",
    brand: "Dewy Skin Co.",
    type: "Influencer",
    stage: "Shortlist · awaiting brand",
    done: 35,
    due: "20 Dec",
  },
  {
    name: "December content",
    brand: "Noor Lawn",
    type: "Social media",
    stage: "Scheduled · 14 of 20",
    done: 70,
    due: "31 Dec",
  },
  {
    name: "Eid Pret Ads",
    brand: "Saheli Pret",
    type: "UGC · 5 videos",
    stage: "Editing · 3 of 5",
    done: 60,
    due: "18 Dec",
  },
];

const columns: Column<Project>[] = [
  {
    header: "Project",
    className: "sm:w-[36%]",
    cell: (p) => (
      <>
        <p className="font-bold">{p.name}</p>
        <p className="text-[13px] text-muted">{p.brand}</p>
      </>
    ),
  },
  { header: "Type", cell: (p) => <Badge>{p.type}</Badge> },
  {
    header: "Stage",
    cell: (p) => (
      <div className="w-[166px]">
        <p className="mb-1.5 text-[13px]">{p.stage}</p>
        <Progress value={p.done} label={`${p.name} progress`} />
      </div>
    ),
  },
  { header: "Due", cell: (p) => <span className="text-muted">{p.due}</span> },
];

const today = [
  { dot: "bg-warning", text: "Review 2 drafts for Summer Lawn Launch" },
  { dot: "bg-warning", text: "LH-07 posts reel at 7 pm" },
  { dot: "bg-success", text: "Dewy Skin Co. paid advance" },
  { dot: "bg-muted", text: "Follow up: 3 brand leads" },
];

const leads = [
  { count: 18, label: "New" },
  { count: 9, label: "Talking" },
  { count: 3, label: "Proposal" },
  { count: 4, label: "Clients" },
];

const heading = "font-sans text-base font-bold tracking-body";

export function AdminHomeSample() {
  return (
    <div className="bg-bg text-text">
      <div className="flex h-16 items-center justify-between gap-3 border-b border-border bg-topbar px-4 sm:px-7">
        <p className="text-[15px] font-bold">Home</p>
        <div className="flex gap-2.5">
          <ThemeToggle />
          <Button variant="solid" size="sm" className="text-sm">
            + New project
          </Button>
        </div>
      </div>
      <div className="p-4 sm:p-7">
        <h2 className="text-h2">Good evening.</h2>
        <p className="mt-3 text-[15px] text-muted">5 approvals waiting and 2 posts due today.</p>
        <div className="mt-[22px] grid grid-cols-2 gap-3.5 xl:grid-cols-4">
          <StatCard label="Active projects" value="7" />
          <StatCard label="Waiting for approval" value="5" />
          <StatCard label="Creator payouts due" value={<MoneyText amount={96000} compact />} />
          <StatCard label="Agency fees this month" value={<MoneyText amount={140000} compact />} />
        </div>
        <div className="mt-[22px] grid items-start gap-[22px] xl:grid-cols-[minmax(0,1fr)_368px]">
          <Card variant="surface" className="overflow-hidden p-0">
            <div className="flex h-[54px] items-center justify-between px-5">
              <h3 className={heading}>Projects</h3>
              <Button variant="quiet" size="sm" className="-mr-3.5">
                View all
              </Button>
            </div>
            <ResponsiveList
              label="Projects"
              rows={projects}
              columns={columns}
              rowKey={(p) => p.name}
              empty={<EmptyState title="No projects yet." />}
            />
          </Card>
          <div className="space-y-[22px]">
            <Card variant="surface" className="p-5">
              <h3 className={heading}>Today</h3>
              <ul className="mt-2.5 text-sm">
                {today.map((item) => (
                  <li key={item.text} className="flex min-h-[30px] items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn("size-2 shrink-0 rounded-full", item.dot)}
                    />
                    {item.text}
                  </li>
                ))}
              </ul>
            </Card>
            <Card variant="surface" className="p-5">
              <h3 className={heading}>Brand leads</h3>
              <ul className="mt-3 grid grid-cols-4 gap-2">
                {leads.map((lead) => (
                  <li key={lead.label} className="rounded-md bg-inset py-2.5 text-center">
                    <p className="font-serif text-[22px] leading-[1.2]">{lead.count}</p>
                    <p className="text-[11px] text-muted">{lead.label}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
