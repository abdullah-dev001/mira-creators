import { SendHorizontal } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";
import { replyErrorText } from "../format";

type Props = {
  max: number;
  placeholder: string;
  /** Resolves when sent; rejects with the database error (text comes back). */
  onSend: (body: string) => Promise<unknown>;
  disabled?: boolean;
};

/**
 * Sticky at the bottom of the post page. Enter sends on a keyboard, Shift+Enter adds a line.
 * The box empties at once; on error the text comes back with a friendly line.
 */
export function ReplyComposer({ max, placeholder, onSend, disabled }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [text]);

  const body = text.trim();
  const over = text.length > max;
  const canSend = body.length > 0 && !over && !disabled;

  function submit() {
    if (!canSend) {
      if (over) setError(replyErrorText(new Error("too-long"), max));
      return;
    }
    setText("");
    setError(null);
    onSend(body).catch((e: unknown) => {
      setError(replyErrorText(e, max));
      setText((current) => (current.trim() ? `${body}\n${current}` : body));
    });
    box.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (e.key === "Enter" && !e.shiftKey && !coarse && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="sticky bottom-0 z-10 -mx-[18px] -mb-[18px] border-t border-border bg-surface px-3 pt-2.5 pb-2.5 sm:-mx-7 sm:-mb-7 sm:px-5 sm:pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="flex items-end gap-1.5">
        <label className="min-w-0 flex-1">
          <span className="sr-only">{placeholder}</span>
          <textarea
            ref={box}
            rows={1}
            value={text}
            disabled={disabled}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            aria-invalid={over || undefined}
            aria-describedby={error ? errorId : undefined}
            enterKeyHint="send"
            className="block max-h-42 min-h-11 w-full resize-none rounded-md border border-border bg-inset px-3 py-2.5 text-base text-text placeholder:text-muted aria-invalid:border-danger sm:text-[15px]"
          />
        </label>
        <IconButton
          aria-label="Send reply"
          onClick={submit}
          disabled={!canSend}
          className={cn(
            canSend && "bg-primary text-primary-fg hover:bg-primary hover:text-primary-fg",
          )}
        >
          <SendHorizontal aria-hidden="true" className="size-5" />
        </IconButton>
      </div>
      <div className="flex items-start justify-between gap-3">
        {error ? (
          <p id={errorId} role="alert" className="pt-1.5 text-[13px] text-danger">
            {error}
          </p>
        ) : (
          <span />
        )}
        {text.length > max - 200 && (
          <span className={cn("shrink-0 pt-1.5 text-xs", over ? "text-danger" : "text-muted")}>
            {text.length.toLocaleString("en-IN")} / {max.toLocaleString("en-IN")}
          </span>
        )}
      </div>
    </div>
  );
}
