import { BadgeCheck, Users } from "lucide-react";
import { useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import {
  CITIES,
  CREATOR_STATUSES,
  NICHES,
  NO_FILTERS,
  PLATFORMS,
  TIERS,
  useCreators,
  type Creator,
  type CreatorFilters,
  type CreatorStatus,
} from "../api";
import { CreatorDrawer } from "./CreatorDrawer";
import { NewCreatorDialog } from "./NewCreatorDialog";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function CreatorsPanel() {
  const [filters, setFilters] = useState<CreatorFilters>(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search);
  const creators = useCreators({ ...filters, search: debounced });
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS) || debounced.trim() !== "";
  const set = (key: keyof CreatorFilters) => (e: ChangeEvent<HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  const columns: Column<Creator>[] = [
    {
      header: "Code",
      cell: (c) => (
        <button
          type="button"
          onClick={() => setOpenId(c.id)}
          className="flex min-h-11 cursor-pointer items-center gap-1.5 text-left font-semibold text-text hover:underline sm:min-h-0"
        >
          {c.code}
          {c.vetted && <BadgeCheck aria-label="Vetted" className="size-4 text-accent" />}
        </button>
      ),
    },
    { header: "City", cell: (c) => c.city ?? "—" },
    {
      header: "Niches",
      cell: (c) => (c.niches.length ? c.niches.map(cap).join(", ") : "—"),
      className: "max-w-48 truncate",
    },
    { header: "Followers", cell: (c) => c.follower_range ?? "—" },
    { header: "ER", cell: (c) => (c.engagement_rate === null ? "—" : `${c.engagement_rate}%`) },
    { header: "Status", cell: (c) => <StatusBadge status={c.status as CreatorStatus} /> },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Input
          type="search"
          aria-label="Search creators"
          placeholder="Search code or city"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="col-span-2 sm:w-56"
        />
        <FilterSelect label="City" value={filters.city} onChange={set("city")} options={CITIES} />
        <FilterSelect
          label="Niche"
          value={filters.niche}
          onChange={set("niche")}
          options={NICHES}
        />
        <FilterSelect
          label="Tier"
          value={filters.tier}
          onChange={set("tier")}
          options={[...TIERS]}
        />
        <FilterSelect
          label="Platform"
          value={filters.platform}
          onChange={set("platform")}
          options={PLATFORMS}
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          onChange={set("status")}
          options={[...CREATOR_STATUSES]}
        />
        <Select
          aria-label="Vetted"
          value={filters.vetted}
          onChange={set("vetted")}
          className="sm:w-36"
        >
          <option value="all">Vetted: any</option>
          <option value="yes">Vetted</option>
          <option value="no">Not vetted</option>
        </Select>
        {filtered && (
          <Button variant="quiet" size="sm" onClick={() => {
              setFilters(NO_FILTERS);
              setSearch("");
            }}>
            Clear filters
          </Button>
        )}
        <div className="col-span-2 sm:ml-auto">
          <NewCreatorDialog onCreated={setOpenId} />
        </div>
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Creators"
          rows={flatRows(creators.data)}
          columns={columns}
          rowKey={(c) => c.id}
          isLoading={creators.isPending}
          isError={creators.isError}
          onRetry={() => creators.refetch()}
          footer={<LoadMore {...creators} />}
          empty={
            <EmptyState icon={Users} title={filtered ? "No creators match." : "No creators yet."} />
          }
        />
      </Card>
      <CreatorDrawer id={openId} onClose={() => setOpenId(null)} />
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
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  options: string[];
}) {
  return (
    <Select aria-label={label} value={value} onChange={onChange} className="sm:w-36">
      <option value="">{label}: any</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {statusLabel(o)}
        </option>
      ))}
    </Select>
  );
}
