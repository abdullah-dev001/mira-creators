import { ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import {
  useDeleteScreenshot,
  useReportFiles,
  useReportFileUrl,
  useUploadScreenshot,
  type ReportFile,
} from "../api";

/** Insights screenshots: images ≤ 10 MB, re-encoded (no EXIF) before upload, private bucket. */
export function ScreenshotsCard({ reportId, locked }: { reportId: string; locked: boolean }) {
  const files = useReportFiles(reportId);
  const upload = useUploadScreenshot(reportId);
  const toast = useToast();
  const [caption, setCaption] = useState("");

  const onFiles = async (list: FileList | null) => {
    for (const file of Array.from(list ?? [])) {
      try {
        await upload.mutateAsync({ file, caption });
      } catch (e) {
        const reason = e instanceof Error ? e.message : "";
        toast(
          reason === "size"
            ? `${file.name}: larger than 10 MB.`
            : reason === "type"
              ? `${file.name}: only JPG, PNG or WebP images.`
              : `${file.name}: could not upload.`,
          "danger",
        );
      }
    }
    setCaption("");
  };

  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">Screenshots</h2>
      {!locked && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Caption for the next upload"
            placeholder="Caption (optional), e.g. LH-07 reel insights"
            maxLength={200}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
          <label className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:bg-inset">
            <ImagePlus aria-hidden="true" className="size-4" />
            {upload.isPending ? "Uploading…" : "Add images"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              disabled={upload.isPending}
              onChange={(e) => {
                void onFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      )}
      {files.isPending ? (
        <Skeleton className="h-32" />
      ) : files.isError ? (
        <EmptyState
          title="Could not load screenshots."
          action={
            <Button variant="outline" size="sm" onClick={() => files.refetch()}>
              Try again
            </Button>
          }
        />
      ) : files.data.length === 0 ? (
        <EmptyState icon={ImagePlus} title="No screenshots yet." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {files.data.map((f) => (
            <Shot key={f.id} file={f} reportId={reportId} locked={locked} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function Shot({ file, reportId, locked }: { file: ReportFile; reportId: string; locked: boolean }) {
  const url = useReportFileUrl(file.storage_path);
  const remove = useDeleteScreenshot(reportId);
  return (
    <li className="space-y-1">
      {url.data ? (
        <img
          src={url.data}
          alt={file.caption ?? "Insights screenshot"}
          loading="lazy"
          className="aspect-[3/4] w-full rounded-md bg-inset object-contain"
        />
      ) : (
        <Skeleton className="aspect-[3/4]" />
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs text-muted">{file.caption ?? "—"}</p>
        {!locked && (
          <ConfirmButton
            trigger={
              <Button variant="quiet" size="sm" aria-label="Delete screenshot">
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            }
            title="Delete this screenshot?"
            description="The image is deleted for good."
            confirmLabel="Delete"
            errorText="Could not delete. Try again."
            onConfirm={() => remove.mutateAsync(file)}
          />
        )}
      </div>
    </li>
  );
}
