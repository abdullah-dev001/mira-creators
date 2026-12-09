import { useState } from "react";
import { AsyncPicker, type PickerOption } from "@/components/ui/AsyncPicker";
import { flatRows } from "@/lib/pagination";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useCreatorPicker, type CreatorOption, type CreatorStatus } from "../api";

type Props = {
  value: string;
  onChange: (id: string, creator: CreatorOption | null) => void;
  /** Fixed first options (e.g. "Create a new creator profile"); their label shows when picked. */
  fixed?: PickerOption[];
  unlinked?: boolean;
  status?: CreatorStatus;
  inline?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/** Admin only: type-to-search creators by code, city, name or handle (20 a page). */
export function CreatorPicker({
  value,
  onChange,
  fixed = [],
  unlinked,
  status,
  inline,
  className,
  ...aria
}: Props) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<CreatorOption | null>(null);
  const query = useCreatorPicker(useDebouncedValue(search), { unlinked, status });
  const rows = flatRows(query.data);
  const label = (c: CreatorOption) => [c.code, c.city].filter(Boolean).join(" · ");
  const toOption = (c: CreatorOption): PickerOption => ({
    id: c.id,
    label: label(c),
    hint:
      [c.legal_name, c.instagram_handle && `@${c.instagram_handle.replace(/^@/, "")}`]
        .filter(Boolean)
        .join(" · ") || null,
  });
  const fixedPick = fixed.find((f) => f.id === value);
  const selected = picked?.id === value ? picked : rows.find((c) => c.id === value);

  return (
    <AsyncPicker
      {...aria}
      className={className}
      inline={inline}
      value={value}
      selectedLabel={fixedPick?.label ?? (selected ? label(selected) : value ? "Selected creator" : "")}
      placeholder="Search code, city, name or handle…"
      search={search}
      onSearch={setSearch}
      fixed={fixed}
      options={rows.map(toOption)}
      onChange={(o) => {
        const creator = rows.find((c) => c.id === o.id) ?? null;
        setPicked(creator);
        onChange(o.id, creator);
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
