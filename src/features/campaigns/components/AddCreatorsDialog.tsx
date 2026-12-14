import { Users } from "lucide-react";
import { useState, type ChangeEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import {
  CITIES,
  NICHES,
  NO_FILTERS,
  TIERS,
  useCreators,
  type CreatorFilters,
} from "@/features/creators/api";
import type { ProjectRow } from "@/features/projects/api";
import { useAddCampaignCreators } from "../api";
import { capitalise, promoCode } from "../format";

type Props = { project: ProjectRow; existing: string[]; trigger: ReactNode };

/** Pick active creators (P04 filters) → rows in "suggested", hidden from the brand. */
export function AddCreatorsDialog({ project, existing, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<CreatorFilters>({ ...NO_FILTERS, status: "active" });
  // id → code, so picks made under an earlier search or page are kept.
  const [picked, setPicked] = useState<Record<string, string>>({});
  const pickedCount = Object.keys(picked).length;
  const [search, setSearch] = useState("");
  const creators = useCreators({ ...filters, search: useDebouncedValue(search) });
  const add = useAddCampaignCreators(project.id);
  const toast = useToast();
  const loaded = flatRows(creators.data);
  const options = loaded.filter((c) => !existing.includes(c.id));
  const set = (key: keyof CreatorFilters) => (e: ChangeEvent<HTMLSelectElement>) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  const submit = () => {
    const chosen = Object.entries(picked).filter(([id]) => !existing.includes(id));
    add.mutate(
      chosen.map(([id, code]) => ({
        creator_id: id,
        promo_code: project.brands ? promoCode(project.brands.name, code) : null,
      })),
      {
        onSuccess: () => {
          toast(`${chosen.length} added as suggested`, "success");
          setPicked({});
          setOpen(false);
        },
        onError: () => toast("Could not add creators. Try again.", "danger"),
      },
    );
  };

  return (
    <Dialog title="Add creators" open={open} onOpenChange={setOpen} trigger={trigger}>
      <Input
        type="search"
        aria-label="Search creators"
        placeholder="Search code or city"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-2"
      />
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["city", "City", CITIES],
            ["niche", "Niche", NICHES],
            ["tier", "Tier", [...TIERS]],
          ] as const
        ).map(([key, label, values]) => (
          <Select key={key} aria-label={label} value={filters[key]} onChange={set(key)}>
            <option value="">{label}</option>
            {values.map((v) => (
              <option key={v} value={v}>
                {capitalise(v)}
              </option>
            ))}
          </Select>
        ))}
      </div>
      <div className="mt-3 max-h-[45dvh] overflow-y-auto">
        {creators.isPending ? (
          <div role="status" aria-label="Loading creators" className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-9" />
            ))}
          </div>
        ) : creators.isError ? (
          <EmptyState
            title="Could not load creators."
            action={
              <Button variant="outline" size="sm" onClick={() => creators.refetch()}>
                Try again
              </Button>
            }
          />
        ) : options.length === 0 && !creators.hasNextPage ? (
          <EmptyState icon={Users} title="No more active creators match." />
        ) : (
          <fieldset>
            <legend className="sr-only">Creators</legend>
            {options.map((c) => (
              <Checkbox
                key={c.id}
                label={[
                  c.code,
                  c.city,
                  c.niches.slice(0, 2).map(capitalise).join(", "),
                  c.follower_range,
                  c.engagement_rate === null ? null : `${c.engagement_rate}%`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                checked={c.id in picked}
                onChange={(e) =>
                  setPicked((p) => {
                    const rest = { ...p };
                    delete rest[c.id];
                    return e.target.checked ? { ...rest, [c.id]: c.code } : rest;
                  })
                }
              />
            ))}
            <LoadMore {...creators} />
          </fieldset>
        )}
      </div>
      <Button
        variant="solid"
        fullWidth
        className="mt-4"
        disabled={pickedCount === 0}
        loading={add.isPending}
        onClick={submit}
      >
        Add {pickedCount || ""}
      </Button>
    </Dialog>
  );
}
