import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, ExternalLink as ExternalIcon, FileText, Upload } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { DateText } from "@/components/ui/DateText";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/toast-context";
import { PlainText } from "@/features/leads/components/parts";
import { kindLabel, platformLabel } from "@/features/projects/format";
import { formatDate } from "@/lib/format";
import { useAddPostLink, useDraftUrl, type DraftFile, type Task } from "../api";
import { taskStatus } from "../format";
import { postLinkSchema, type PostLinkValues } from "../schemas";
import { DraftUploadDialog } from "./DraftUpload";

export function TaskBadge({ status }: { status: string }) {
  const s = taskStatus(status);
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

/** Copies a value (promo code) and says so. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          toast(`${label} copied`, "success");
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast("Could not copy. Press and hold to copy instead.", "danger");
        }
      }}
    >
      {copied ? (
        <Check aria-hidden="true" className="size-4" />
      ) : (
        <Copy aria-hidden="true" className="size-4" />
      )}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

/** Small label + value tile, as on the creator home screenshot. */
export function InfoTile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-inset px-4 py-3">
      <p className="text-[13px] text-muted">{label}</p>
      <div className="mt-0.5 truncate font-semibold">{children}</div>
    </div>
  );
}

/** One deliverable in the task detail checklist: status, Mira's feedback, versions, actions. */
export function DeliverableItem({ task }: { task: Task }) {
  const [upload, setUpload] = useState(false);
  const done = task.status === "published";
  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border ${
              done ? "border-transparent bg-success/20 text-success" : "border-border"
            }`}
          >
            {done && <Check className="size-3.5" />}
          </span>
          <div className="min-w-0">
            <p className="font-semibold break-words">{task.title}</p>
            <p className="text-xs text-muted">
              {[kindLabel(task.kind), platformLabel(task.platform)].filter(Boolean).join(" · ")}
              {task.due_date && ` · due ${formatDate(task.due_date)}`}
            </p>
          </div>
        </div>
        <TaskBadge status={task.status} />
      </div>

      {task.creator_feedback && (
        <div className="space-y-1">
          <p className="text-[13px] font-semibold">Feedback from Mira</p>
          <PlainText>{task.creator_feedback}</PlainText>
        </div>
      )}
      {task.caption && task.can_post && (
        <div className="space-y-1">
          <p className="text-[13px] font-semibold">Approved caption</p>
          <PlainText>{task.caption}</PlainText>
        </div>
      )}

      {task.can_upload && (
        <>
          <Button variant="solid" fullWidth className="sm:w-auto" onClick={() => setUpload(true)}>
            <Upload aria-hidden="true" className="size-4" />
            {task.files.length ? "Upload new version" : "Upload draft"}
          </Button>
          <DraftUploadDialog task={task} open={upload} onOpenChange={setUpload} />
        </>
      )}
      {task.can_post && <PostLinkForm task={task} />}
      {task.files.length > 0 && <DraftHistory files={task.files} />}
    </li>
  );
}

function PostLinkForm({ task }: { task: Task }) {
  const add = useAddPostLink();
  const toast = useToast();
  const [editing, setEditing] = useState(!task.published_url);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PostLinkValues>({
    resolver: zodResolver(postLinkSchema),
    defaultValues: { url: task.published_url ?? "" },
  });

  if (!editing && task.published_url) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-inset p-3 text-sm">
        <a
          href={task.published_url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-accent underline underline-offset-2"
        >
          <ExternalIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">Your live post</span>
        </a>
        <Button variant="quiet" size="sm" onClick={() => setEditing(true)}>
          Change link
        </Button>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="space-y-2"
      onSubmit={handleSubmit((v) =>
        add.mutate(
          { id: task.id, url: v.url },
          {
            onSuccess: () => {
              toast("Post link saved", "success");
              setEditing(false);
            },
          },
        ),
      )}
    >
      <Field
        label="Add post link"
        hint="Post it first, then paste the link of the live post."
        error={errors.url?.message}
      >
        {(control) => (
          <Input
            {...control}
            {...register("url")}
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://www.instagram.com/reel/…"
          />
        )}
      </Field>
      <FieldError>{add.error && "Could not save the link. Check it and try again."}</FieldError>
      <Button type="submit" variant="solid" loading={add.isPending} fullWidth className="sm:w-auto">
        Save post link
      </Button>
    </form>
  );
}

function DraftHistory({ files }: { files: DraftFile[] }) {
  return (
    <details className="group rounded-md border border-border">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold">
        Your versions · {files.length}
      </summary>
      <ul className="divide-y divide-border border-t border-border">
        {files.map((f) => (
          <li key={f.id} className="space-y-1 p-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">v{f.version}</span>
              <span className="text-xs text-muted">
                <DateText value={f.created_at} relative />
              </span>
            </div>
            <DraftLink file={f} />
            {f.note && <p className="text-[13px] break-words text-muted">{f.note}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}

function DraftLink({ file }: { file: DraftFile }) {
  const url = useDraftUrl(file.storage_path);
  const href = file.external_url ?? url.data;
  const label = file.external_url
    ? "Drive video"
    : file.mime === "application/pdf"
      ? "PDF"
      : "Image";
  if (!href) return <p className="text-[13px] text-muted">{label}</p>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="inline-flex items-center gap-1.5 font-semibold text-accent underline underline-offset-2"
    >
      <FileText aria-hidden="true" className="size-4" />
      Open {label.toLowerCase()}
    </a>
  );
}
