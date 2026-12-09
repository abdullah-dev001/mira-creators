import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { Skeleton } from "@/components/ui/Skeleton";
import { flatRows } from "@/lib/pagination";
import { useDeliverables } from "../api";
import { FilePreview } from "./FilePreview";

/** Every file of every deliverable in the project, newest version first. */
export function FilesTab({ projectId }: { projectId: string }) {
  const deliverables = useDeliverables(projectId);
  if (deliverables.isPending) {
    return (
      <div role="status" aria-label="Loading files" className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    );
  }
  if (deliverables.isError) {
    return (
      <Card variant="surface">
        <EmptyState
          title="Could not load files."
          action={
            <Button variant="outline" size="sm" onClick={() => deliverables.refetch()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  }
  const files = flatRows(deliverables.data).flatMap((d) =>
    d.deliverable_files.map((f) => ({ ...f, deliverableTitle: d.title })),
  );
  if (files.length === 0 && !deliverables.hasNextPage) {
    return (
      <Card variant="surface">
        <EmptyState icon={Paperclip} title="No files yet. Add them from a deliverable." />
      </Card>
    );
  }
  return (
    <>
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {files.map((f) => (
        <li key={f.id}>
          <Card variant="surface" className="space-y-2">
            <p className="truncate text-sm font-semibold">{f.deliverableTitle}</p>
            <FilePreview file={f} />
          </Card>
        </li>
      ))}
    </ul>
    <LoadMore {...deliverables} />
    </>
  );
}
