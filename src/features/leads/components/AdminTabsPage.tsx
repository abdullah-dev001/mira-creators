import type { ReactNode } from "react";
import { useSearchParams } from "react-router";
import { Tabs } from "@/components/ui/Tabs";

type Props = { title: string; tabs: { value: string; label: string; content: ReactNode }[] };

/** Admin page with tabs; the open tab lives in `?tab=` so it survives reloads and links. */
export function AdminTabsPage({ title, tabs }: Props) {
  const [params, setParams] = useSearchParams();
  const value = tabs.some((t) => t.value === params.get("tab"))
    ? (params.get("tab") as string)
    : tabs[0].value;
  return (
    <>
      {/* From 640px the top bar already shows the title. */}
      <h1 className="mb-4 text-h2 sm:sr-only">{title}</h1>
      <Tabs
        label={title}
        tabs={tabs}
        value={value}
        onValueChange={(v) => setParams({ tab: v }, { replace: true })}
      />
    </>
  );
}
