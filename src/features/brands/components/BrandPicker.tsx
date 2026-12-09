import { useState } from "react";
import { AsyncPicker, type PickerOption } from "@/components/ui/AsyncPicker";
import { flatRows } from "@/lib/pagination";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useBrandPicker, type BrandOption } from "../api";

type Props = {
  value: string;
  onChange: (id: string, brand: BrandOption | null) => void;
  /** Shown when value is "" (e.g. "All brands" in a filter); also offered as the first option. */
  emptyLabel?: string;
  hideEnded?: boolean;
  inline?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/** Type-to-search brand picker (database search, 20 a page). */
export function BrandPicker({
  value,
  onChange,
  emptyLabel,
  hideEnded,
  inline,
  className,
  ...aria
}: Props) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<BrandOption | null>(null);
  const query = useBrandPicker(useDebouncedValue(search), { hideEnded });
  const rows = flatRows(query.data);
  const toOption = (b: BrandOption): PickerOption => ({
    id: b.id,
    label: b.name,
    hint: [b.city, b.status === "active" ? null : b.status].filter(Boolean).join(" · ") || null,
  });
  const selected = value ? (picked?.id === value ? picked : rows.find((b) => b.id === value)) : null;

  return (
    <AsyncPicker
      {...aria}
      className={className}
      inline={inline}
      value={value}
      selectedLabel={selected?.name ?? (value ? "Selected brand" : (emptyLabel ?? ""))}
      placeholder="Search brands…"
      search={search}
      onSearch={setSearch}
      fixed={emptyLabel ? [{ id: "", label: emptyLabel }] : []}
      options={rows.map(toOption)}
      onChange={(o) => {
        const brand = rows.find((b) => b.id === o.id) ?? null;
        setPicked(brand);
        onChange(o.id, brand);
      }}
      isLoading={query.isFetching && !query.isFetchingNextPage}
      isError={query.isError}
      hasMore={query.hasNextPage}
      loadingMore={query.isFetchingNextPage}
      onMore={() => query.fetchNextPage()}
      onRetry={() => query.refetch()}
    />
  );
}
