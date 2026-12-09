import { EyeOff, FileText, ImageIcon } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import { useFileUrl, type Attachment, type Message } from "../api";
import { fileSize, splitLinks, timeLabel } from "../format";

type Props = { message: Message; first: boolean; viewerIsAdmin: boolean };

/** One Slack-style row. Text is always plain text; only messages from Mira get clickable links. */
export function MessageItem({ message: m, first, viewerIsAdmin }: Props) {
  return (
    <li className={cn("flex gap-3 px-4 sm:px-5", first ? "pt-3" : "pt-0.5")}>
      <div className="w-9 shrink-0">{first && <Avatar name={m.sender_label} />}</div>
      <div className={cn("min-w-0 flex-1", m.pending && "opacity-60")}>
        {first && (
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-bold">{m.sender_label}</span>
            {m.from_mira && !viewerIsAdmin && !m.is_me && <Badge>Mira</Badge>}
            <time dateTime={m.created_at} className="text-xs text-muted">
              {timeLabel(m.created_at)}
            </time>
          </div>
        )}
        {m.body.trim() && (
          <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap [overflow-wrap:anywhere]">
            {m.from_mira ? <LinkedText text={m.body} /> : m.body}
          </p>
        )}
        {m.attachments.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {m.attachments.map((a, i) => (
              <li key={a.path || i} className="max-w-full">
                <AttachmentView file={a} />
              </li>
            ))}
          </ul>
        )}
        {m.was_masked && viewerIsAdmin && m.original_body !== null && (
          <MaskedOriginal original={m.original_body} />
        )}
        {m.was_masked && m.is_me && !viewerIsAdmin && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            <EyeOff aria-hidden="true" className="size-3.5" /> Contact details hidden
          </p>
        )}
        {m.pending && <p className="text-xs text-muted">Sending…</p>}
      </div>
    </li>
  );
}

function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map((s, i) =>
    s.kind === "link" ? (
      <a
        key={i}
        href={s.value}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-accent underline underline-offset-2"
      >
        {s.value}
      </a>
    ) : (
      <span key={i}>{s.value}</span>
    ),
  );
}

function MaskedOriginal({ original }: { original: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer"
      >
        <Badge tone="warning">{open ? "Hide original" : "Masked · view original"}</Badge>
      </button>
      {open && (
        <p className="mt-1.5 rounded-md border border-border bg-inset px-3 py-2 text-sm break-words whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">
          {original}
        </p>
      )}
    </div>
  );
}

function AttachmentView({ file }: { file: Attachment }) {
  const url = useFileUrl(file.path);
  const isImage = file.mime.startsWith("image/");
  if (isImage && url.data) {
    return (
      <a href={url.data} target="_blank" rel="noopener noreferrer" className="block">
        <img
          src={url.data}
          alt={file.name}
          loading="lazy"
          className="max-h-60 max-w-full rounded-md border border-border object-cover sm:max-w-xs"
        />
      </a>
    );
  }
  const Icon = isImage ? ImageIcon : FileText;
  const chip = (
    <>
      <Icon aria-hidden="true" className="size-5 shrink-0 text-accent" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{file.name}</span>
        <span className="block text-xs text-muted">
          {file.size ? fileSize(file.size) : ""}
          {!file.path ? " · uploading" : url.isError ? " · could not load" : ""}
        </span>
      </span>
    </>
  );
  const classes =
    "flex min-h-12 max-w-full items-center gap-2.5 rounded-md border border-border bg-surface px-3 py-2 sm:max-w-xs";
  return url.data ? (
    <a href={url.data} target="_blank" rel="noopener noreferrer" className={cn(classes, "hover:bg-inset")}>
      {chip}
    </a>
  ) : (
    <div className={classes}>{chip}</div>
  );
}
