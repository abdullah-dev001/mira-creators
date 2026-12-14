import { Paperclip, SendHorizontal, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { ACCEPT, FILE_TYPES, MAX_FILE_BYTES } from "@/features/projects/files";
import { cn } from "@/lib/cn";
import { useSendMessage } from "../api";
import { MAX_ATTACHMENTS, MESSAGE_MAX, fileSize, sendErrorText } from "../format";
import { sendMessageSchema } from "../schemas";

type Props = { threadId: string; fullScreen: boolean };

/**
 * Enter sends, Shift+Enter adds a line. The box empties at once (optimistic); if the database
 * refuses (rate limit, length, files) the text and files come back and a friendly line shows.
 */
export function Composer({ threadId, fullScreen }: Props) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const send = useSendMessage();

  // Grows with the text up to ~6 lines.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [text]);

  function submit() {
    const body = text.trim();
    const parsed = sendMessageSchema.safeParse({ body, files });
    if (!parsed.success) {
      const reason = parsed.error.issues[0]?.message;
      if (reason !== "empty") setError(sendErrorText(new Error(reason)));
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      // Keep the text and files where they are.
      setError(sendErrorText(new Error("offline")));
      return;
    }
    const sentFiles = files;
    setText("");
    setFiles([]);
    setError(null);
    send.mutate(
      { threadId, body, files: sentFiles, id: crypto.randomUUID() },
      {
        onError: (e) => {
          setError(sendErrorText(e));
          setText((current) => (current.trim() ? `${body}\n${current}` : body));
          setFiles((current) => [...sentFiles, ...current].slice(0, MAX_ATTACHMENTS));
        },
      },
    );
    box.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list);
    const bad = picked.find((f) => f.size > MAX_FILE_BYTES || (f.type && !(f.type in FILE_TYPES)));
    if (bad) {
      setError(sendErrorText(new Error(bad.size > MAX_FILE_BYTES ? "size" : "type")));
      return;
    }
    const next = [...files, ...picked];
    if (next.length > MAX_ATTACHMENTS) setError(sendErrorText(new Error("too-many")));
    else setError(null);
    setFiles(next.slice(0, MAX_ATTACHMENTS));
  }

  const over = text.length > MESSAGE_MAX;
  const canSend = (text.trim().length > 0 || files.length > 0) && !over;

  return (
    <div
      className={cn(
        "shrink-0 border-t border-border bg-surface px-3 pt-2.5 sm:px-5",
        fullScreen ? "pb-[max(10px,env(safe-area-inset-bottom))] md:pb-4" : "pb-2.5 sm:pb-4",
      )}
    >
      {files.length > 0 && (
        <ul aria-label="Files to send" className="mb-2 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex max-w-full items-center gap-1 rounded-full bg-inset py-0.5 pr-0.5 pl-3 text-[13px]"
            >
              <span className="max-w-44 truncate">{f.name}</span>
              <span className="text-muted">{fileSize(f.size)}</span>
              <IconButton
                aria-label={`Remove ${f.name}`}
                className="size-9 sm:size-8"
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
              >
                <X aria-hidden="true" className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-1.5">
        <IconButton
          aria-label="Attach image or PDF"
          onClick={() => picker.current?.click()}
          disabled={files.length >= MAX_ATTACHMENTS}
        >
          <Paperclip aria-hidden="true" className="size-5" />
        </IconButton>
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <label className="min-w-0 flex-1">
          <span className="sr-only">Message</span>
          <textarea
            ref={box}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={onKeyDown}
            placeholder="Write a message"
            aria-invalid={over || undefined}
            aria-describedby={error ? `composer-error-${threadId}` : undefined}
            enterKeyHint="send"
            className="block max-h-42 min-h-11 w-full resize-none rounded-md border border-border bg-inset px-3 py-2.5 text-base text-text placeholder:text-muted aria-invalid:border-danger sm:text-[15px]"
          />
        </label>
        <IconButton
          aria-label="Send"
          onClick={submit}
          disabled={!canSend}
          className={cn(
            canSend && "bg-primary text-primary-fg hover:bg-primary hover:text-primary-fg",
          )}
        >
          <SendHorizontal aria-hidden="true" className="size-5" />
        </IconButton>
      </div>

      <div className="flex min-h-0 items-start justify-between gap-3">
        {error ? (
          <p
            id={`composer-error-${threadId}`}
            role="alert"
            className="pt-1.5 text-[13px] text-danger"
          >
            {error}
          </p>
        ) : (
          <span />
        )}
        {text.length > MESSAGE_MAX - 300 && (
          <span className={cn("shrink-0 pt-1.5 text-xs", over ? "text-danger" : "text-muted")}>
            {text.length.toLocaleString("en-IN")} / {MESSAGE_MAX.toLocaleString("en-IN")}
          </span>
        )}
      </div>
    </div>
  );
}
