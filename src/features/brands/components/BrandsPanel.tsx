import { Store } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StatusFilter } from "@/features/leads/components/parts";
import { BRAND_STATUSES, useBrands, type BrandListRow, type BrandStatus } from "../api";
import { serviceLabel } from "@/features/leads/format";
import { BrandDrawer } from "./BrandDrawer";
import { NewBrandDialog } from "./NewBrandDialog";
import { industryLabel } from "../format";
import { BrandLogo } from "./parts";

const serviceName = (key: string) => serviceLabel(key as Parameters<typeof serviceLabel>[0]) ?? key;

export function BrandsPanel() {
  const [status, setStatus] = useState<BrandStatus | "all">("all");
  const [search, setSearch] = useState("");
  const deferred = useDeferredValue(search);
  const [openId, setOpenId] = useState<string | null>(null);
  const brands = useBrands({ status, search: deferred });
  const filtered = status !== "all" || deferred.trim() !== "";

  const columns: Column<BrandListRow>[] = [
    {
      header: "Brand",
      cell: (b) => (
        <button
          type="button"
          onClick={() => setOpenId(b.id)}
          className="flex min-h-11 cursor-pointer items-center gap-3 text-left sm:min-h-0"
        >
          <BrandLogo brand={b} />
          <span className="font-semibold text-text hover:underline">{b.name}</span>
        </button>
      ),
    },
    { header: "Industry", cell: (b) => industryLabel(b.industry) },
    { header: "City", cell: (b) => b.city ?? "—" },
    {
      header: "Active services",
      cell: (b) => {
        const names = b.brand_services
          .filter((s) => s.status === "active")
          .map((s) => serviceName(s.service_key));
        return names.length ? names.join(", ") : "—";
      },
      className: "max-w-56 truncate",
    },
    { header: "Status", cell: (b) => <StatusBadge status={b.status as BrandStatus} /> },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or city"
          aria-label="Search brands"
          className="sm:max-w-xs"
        />
        <StatusFilter
          label="Status"
          statuses={[...BRAND_STATUSES]}
          value={status}
          onChange={setStatus}
        />
        <div className="sm:ml-auto">
          <NewBrandDialog onCreated={setOpenId} />
        </div>
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Brands"
          rows={flatRows(brands.data)}
          columns={columns}
          rowKey={(b) => b.id}
          isLoading={brands.isPending}
          isError={brands.isError}
          onRetry={() => brands.refetch()}
          footer={<LoadMore {...brands} />}
          empty={
            <EmptyState icon={Store} title={filtered ? "No brands match." : "No brands yet."} />
          }
        />
      </Card>
      <BrandDrawer id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}
