import { zodResolver } from "@hookform/resolvers/zod";
import { FileUp, Link2 } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, FieldError } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Progress } from "@/components/ui/Progress";
import { useToast } from "@/components/ui/toast-context";
import { ACCEPT, drivePreviewUrl, MAX_FILE_BYTES } from "@/features/projects/files";
import { cn } from "@/lib/cn";
import { useSubmitDraft, type Task } from "../api";
import { driveDraftSchema, type DriveDraftValues } from "../schemas";

type Mode = "video" | "file";

function uploadError(error: unknown) {
  const msg = error instanceof Error ? error.message : "";
  if (msg === "size") return "That file is over 10 MB. Videos go through Google Drive.";
  if (msg === "type") return "Use a JPG, PNG, WebP image or a PDF.";
  if (msg === "closed") return "This deliverable is not waiting for a draft any more.";
  return "Could not send your draft. Check your connection and try again.";
}

/** "Upload draft": videos as a Google Drive link (D-14), images/PDFs up to 10 MB. */
export function DraftUploadDialog({
  task,
  open,
  onOpenChange,
}: {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>(task.kind === "post" ? "file" : "video");
  return (
    <Dialog
      title={`Upload draft · ${task.title}`}
      description={`Version ${task.current_version + 1}. Only Mira sees your draft.`}
      open={open}
      onOpenChange={onOpenChange}
    >
      <div className="mt-4 space-y-4">
        <div role="group" aria-label="Draft type" className="grid grid-cols-2 gap-2">
          {(
            [
              ["video", "Video (Drive link)", Link2],
              ["file", "Image or PDF", FileUp],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border px-3 text-sm font-semibold",
                mode === value
                  ? "border-transparent bg-chip text-chip-fg"
                  : "border-border text-muted hover:text-text",
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </button>
          ))}
        </div>
        {mode === "video" ? (
          <DriveForm task={task} onDone={() => onOpenChange(false)} />
        ) : (
          <FileForm task={task} onDone={() => onOpenChange(false)} />
        )}
      </div>
    </Dialog>
  );
}

function DriveForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const submit = useSubmitDraft();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<DriveDraftValues>({
    resolver: zodResolver(driveDraftSchema),
    defaultValues: { url: "", note: "" },
  });
  const preview = drivePreviewUrl((useWatch({ control, name: "url" }) ?? "").trim());

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        submit.mutate(
          { source: "link", task, url: v.url, note: v.note },
          {
            onSuccess: () => {
              toast("Draft sent to Mira", "success");
              onDone();
            },
          },
        ),
      )}
    >
      <ol className="list-decimal space-y-1 rounded-md bg-inset p-3 ps-8 text-[13px] text-muted">
        <li>Upload the video to your Google Drive.</li>
        <li>
          Tap <b className="text-text">Share</b>, set General access to{" "}
          <b className="text-text">Anyone with the link</b>.
        </li>
        <li>
          Tap <b className="text-text">Copy link</b> and paste it below.
        </li>
      </ol>
      <Field label="Google Drive link" error={errors.url?.message}>
        {(control) => (
          <Input
            {...control}
            {...register("url")}
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://drive.google.com/file/d/…"
          />
        )}
      </Field>
      {preview && (
        <div className="overflow-hidden rounded-md border border-border bg-inset">
          <iframe
            src={preview}
            title="Drive preview"
            className="aspect-video w-full"
            allow="autoplay"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
          <p className="p-2 text-xs text-muted">
            If the preview asks for access, change sharing to "Anyone with the link".
          </p>
        </div>
      )}
      <Field label="Note for Mira (optional)" error={errors.note?.message}>
        {(control) => <Textarea {...control} {...register("note")} rows={2} />}
      </Field>
      <FieldError>{submit.error && uploadError(submit.error)}</FieldError>
      <Button type="submit" variant="solid" fullWidth loading={submit.isPending}>
        Send draft
      </Button>
    </form>
  );
}

function FileForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const submit = useSubmitDraft();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function send() {
    if (!file) return setError("Choose a file first.");
    if (file.size > MAX_FILE_BYTES) return setError(uploadError(new Error("size")));
    if (note.trim().length > 1000) return setError("Keep the note under 1000 characters.");
    setError(null);
    setProgress(0);
    submit.mutate(
      { source: "upload", task, file, note, onProgress: setProgress },
      {
        onSuccess: () => {
          toast("Draft sent to Mira", "success");
          onDone();
        },
        onError: (e) => setError(uploadError(e)),
      },
    );
  }

  return (
    <div className="space-y-4">
      <Field label="Image or PDF" hint="JPG, PNG, WebP or PDF, up to 10 MB.">
        {(control) => (
          <Input
            {...control}
            type="file"
            accept={ACCEPT}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="py-2"
          />
        )}
      </Field>
      <Field label="Note for Mira (optional)">
        {(control) => (
          <Textarea {...control} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        )}
      </Field>
      {submit.isPending && <Progress value={progress} label="Upload progress" />}
      <FieldError>{error}</FieldError>
      <Button variant="solid" fullWidth loading={submit.isPending} onClick={send}>
        Send draft
      </Button>
    </div>
  );
}
