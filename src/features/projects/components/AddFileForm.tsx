import { Link2, Upload } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { cn } from "@/lib/cn";
import { FILE_KINDS, useAddFile, type Deliverable, type FileKind } from "../api";
import { ACCEPT, MAX_FILE_BYTES } from "../files";
import { kindLabel } from "../format";
import { driveLinkSchema, fileFormSchema } from "../schemas";

type Source = "upload" | "link";

/**
 * New file version. Images and PDFs (≤ 10 MB) go to the private bucket; videos are never uploaded:
 * paste a Google Drive link instead (D-14). Brands only ever get links from Mira's own Drive.
 */
export function AddFileForm({ projectId, deliverable }: { projectId: string; deliverable: Deliverable }) {
  const [source, setSource] = useState<Source>("link");
  const [kind, setKind] = useState<FileKind>("draft");
  const nextVersion = (k: FileKind) =>
    String(k === "draft" ? deliverable.current_version + 1 : Math.max(1, deliverable.current_version));
  const [version, setVersion] = useState(nextVersion("draft"));
  const [note, setNote] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const input = useRef<HTMLInputElement>(null);
  const add = useAddFile(projectId);
  const toast = useToast();

  function reset() {
    setUrl("");
    setFile(null);
    setNote("");
    setErrors({});
    if (input.current) input.current.value = "";
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const base = fileFormSchema.safeParse({ kind, version, note });
    const next: Record<string, string> = {};
    if (!base.success) for (const i of base.error.issues) next[String(i.path[0])] ??= i.message;
    if (source === "link") {
      const link = driveLinkSchema.safeParse(url);
      if (!link.success) next.url = link.error.issues[0].message;
    } else if (!file) next.file = "Choose an image or PDF.";
    else if (file.size > MAX_FILE_BYTES) next.file = "Files must be 10 MB or less.";
    setErrors(next);
    if (Object.keys(next).length || !base.success) return;

    const common = { deliverableId: deliverable.id, ...base.data };
    add.mutate(
      source === "link"
        ? { ...common, source, url: url.trim() }
        : { ...common, source, file: file as File },
      {
        onSuccess: () => {
          toast("File added", "success");
          reset();
          setVersion(nextVersion(kind === "draft" ? "final" : kind));
        },
        onError: (err) => {
          const msg =
            err.message === "type"
              ? "Only JPG, PNG, WebP or PDF. Videos go on Google Drive."
              : err.message === "size"
                ? "Files must be 10 MB or less."
                : "Could not add the file. Try again.";
          toast(msg, "danger");
        },
      },
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-3 rounded-md bg-inset p-3">
      <div role="group" aria-label="File source" className="grid grid-cols-2 gap-1 rounded-md bg-surface p-1">
        {(
          [
            ["link", "Drive link", Link2],
            ["upload", "Image / PDF", Upload],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={source === value}
            onClick={() => {
              setSource(value);
              setErrors({});
            }}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-sm text-sm font-semibold sm:min-h-9",
              source === value ? "bg-chip text-chip-fg" : "text-muted hover:text-text",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {source === "link" ? (
        <Field
          label="Google Drive link"
          hint="Videos only live on Drive, shared as “Anyone with the link”. For brands, use a copy in Mira's Drive."
          error={errors.url}
        >
          {(c) => (
            <Input
              {...c}
              type="url"
              inputMode="url"
              maxLength={500}
              placeholder="https://drive.google.com/file/d/…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          )}
        </Field>
      ) : (
        <Field
          label="File"
          hint="JPG, PNG, WebP or PDF, 10 MB max. Watermarked previews are stamped automatically."
          error={errors.file}
        >
          {(c) => (
            <Input
              {...c}
              ref={input}
              type="file"
              accept={ACCEPT}
              className="pt-2.5"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          )}
        </Field>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
        <Field label="Kind" error={errors.kind}>
          {(c) => (
            <Select
              {...c}
              value={kind}
              onChange={(e) => {
                const k = e.target.value as FileKind;
                setKind(k);
                setVersion(nextVersion(k));
              }}
            >
              {FILE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {kindLabel(k)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Version" error={errors.version}>
          {(c) => (
            <Input
              {...c}
              inputMode="numeric"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Note (optional)" error={errors.note}>
        {(c) => (
          <Input {...c} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        )}
      </Field>
      <Button type="submit" variant="solid" fullWidth loading={add.isPending}>
        Add file
      </Button>
    </form>
  );
}
