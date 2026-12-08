import { MoreHorizontal, Search } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Badge } from "@/components/ui/Chip";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { Dropdown } from "@/components/ui/Dropdown";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { Input, Textarea } from "@/components/ui/Input";
import { MoneyText } from "@/components/ui/MoneyText";
import { Progress } from "@/components/ui/Progress";
import { ResponsiveList } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Spinner } from "@/components/ui/Spinner";
import { StageBar } from "@/components/ui/StageBar";
import { ALL_STATUSES } from "@/components/ui/status";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/toast-context";
import { Tooltip } from "@/components/ui/Tooltip";
import type { Theme } from "@/stores/ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card variant="surface" className="space-y-3">
      <h3 className="font-sans text-base font-bold tracking-body">{title}</h3>
      {children}
    </Card>
  );
}

const row = "flex flex-wrap items-center gap-3";

export function ComponentGallery({ theme }: { theme: Theme }) {
  const toast = useToast();
  const [on, setOn] = useState(true);
  const [tab, setTab] = useState("brief");

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section title="Buttons">
        <div className={row}>
          <Button variant="solid">Approve</Button>
          <Button variant="outline">Pass</Button>
          <Button variant="quiet">View all</Button>
          <Button variant="danger">Remove</Button>
        </div>
        <div className={row}>
          <Button variant="solid" size="sm">
            Small
          </Button>
          <Button variant="solid" size="lg">
            Large
          </Button>
          <Button variant="solid" loading>
            Saving
          </Button>
          <Button variant="outline" disabled>
            Disabled
          </Button>
          <IconButton aria-label="Search">
            <Search aria-hidden="true" className="size-[18px]" />
          </IconButton>
        </div>
        <Button variant="solid" fullWidth>
          Send brief
        </Button>
      </Section>

      <Section title="Form">
        <Field label="Brand name" hint="As it should appear on invoices.">
          {(control) => <Input {...control} placeholder="Noor Lawn" />}
        </Field>
        <Field label="Email" error="Enter a valid email.">
          {(control) => <Input {...control} type="email" defaultValue="hello@" />}
        </Field>
        <Field label="Service">
          {(control) => (
            <Select {...control}>
              <option>Influencer marketing</option>
              <option>UGC videos</option>
            </Select>
          )}
        </Field>
        <Field label="Brief">{(control) => <Textarea {...control} />}</Field>
        <Checkbox label="Visible to brand" defaultChecked />
        <Switch label="Email updates" checked={on} onCheckedChange={setOn} />
      </Section>

      <Section title="Badges and statuses">
        <div className={row}>
          <Badge>Influencer</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="danger">Danger</Badge>
          <Badge tone="muted">Muted</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_STATUSES.map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
        </div>
      </Section>

      <Section title="Stages, progress, tabs">
        <StageBar
          stages={[
            "brief",
            "proposal",
            "shortlist",
            "contracting",
            "drafts",
            "live",
            "report",
            "closed",
          ]}
          current="shortlist"
        />
        <Progress value={62} label="Sample progress" />
        <Tabs
          label="Project sections"
          value={tab}
          onValueChange={setTab}
          tabs={[
            { value: "brief", label: "Brief", content: "Brief content" },
            { value: "creators", label: "Creators", content: "Creator list" },
            { value: "money", label: "Money", content: "Fees and invoices" },
          ]}
        />
      </Section>

      <Section title="Overlays">
        <div className={row}>
          <Dialog
            title="Send brief"
            description="Modal on desktop, bottom sheet on phones."
            trigger={<Button variant="outline">Open dialog</Button>}
          >
            <Field label="Note">{(control) => <Input {...control} />}</Field>
          </Dialog>
          <Dropdown
            trigger={
              <IconButton aria-label="More actions">
                <MoreHorizontal aria-hidden="true" className="size-[18px]" />
              </IconButton>
            }
            items={[
              { label: "Edit", onSelect: () => toast("Edit chosen") },
              {
                label: "Delete",
                danger: true,
                onSelect: () => toast("Could not delete", "danger"),
              },
            ]}
          />
          <Button variant="outline" onClick={() => toast("Saved", "success")}>
            Show toast
          </Button>
          <Tooltip text="Agency fee is shown separately">
            <Button variant="quiet">Tooltip</Button>
          </Tooltip>
        </div>
      </Section>

      <Section title="Avatar, money, date, loading">
        <div className={row}>
          <Avatar name="Noor Lawn" size="sm" />
          <Avatar name="Dewy Skin" />
          <Avatar name="Saheli Pret" size="lg" />
          <Avatar name="Y" shape="square" />
          <MoneyText amount={120000} />
          <DateText value="2026-12-14" />
          <Spinner />
        </div>
        <Skeleton />
        <Skeleton className="h-11" />
      </Section>

      <Section title="List states">
        <ResponsiveList
          label="Invoices"
          rows={[]}
          columns={[]}
          rowKey={() => ""}
          empty={
            <EmptyState
              title="No invoices yet."
              action={
                <Button variant="solid" size="sm">
                  New invoice
                </Button>
              }
            />
          }
        />
        <ResponsiveList
          label="Reports"
          rows={[]}
          columns={[]}
          rowKey={() => ""}
          empty={null}
          isError
          onRetry={() => {}}
        />
        <ResponsiveList
          label="Creators"
          rows={[]}
          columns={[]}
          rowKey={() => ""}
          empty={null}
          isLoading
        />
      </Section>

      <Section title="Logo">
        <div className={row}>
          <Logo tone={theme === "dark" ? "blush" : "aubergine"} className="w-28" />
          <Logo
            variant="horizontal"
            tone={theme === "dark" ? "cream" : "charcoal"}
            className="w-44"
          />
          <Logo
            variant="wordmark"
            tone={theme === "dark" ? "cream" : "aubergine"}
            className="w-24"
          />
          <Logo variant="icon" tone={theme === "dark" ? "blush" : "aubergine"} className="w-10" />
        </div>
      </Section>
    </div>
  );
}
