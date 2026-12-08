import { ImageOff } from "lucide-react";
import { cn } from "@/lib/cn";
import { useSampleUrl } from "../api";
import { codePrefix } from "../format";

/** "LH" square for a creator code (never a face or a name). */
export function CodeAvatar({ code }: { code: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-grid size-9 shrink-0 place-items-center rounded-md bg-avatar text-[13px] font-bold text-avatar-fg"
    >
      {codePrefix(code)}
    </span>
  );
}

type SampleProps = { path: string; label: string; className?: string; large?: boolean };

/**
 * A watermarked sample from a signed URL. No right-click / drag / long-press save, and a "Mira."
 * mark on top (the file itself is watermarked too).
 */
export function SampleImage({ path, label, className, large }: SampleProps) {
  const url = useSampleUrl(path);
  return (
    <div
      className={cn("relative overflow-hidden rounded-md bg-inset select-none", className)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {url.data ? (
        <img
          src={url.data}
          alt={label}
          loading="lazy"
          draggable={false}
          referrerPolicy="no-referrer"
          className="pointer-events-none size-full object-cover [-webkit-touch-callout:none]"
        />
      ) : url.isError ? (
        <span className="grid size-full place-items-center text-muted">
          <ImageOff aria-label="Sample could not load" className="size-5" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="block size-full animate-pulse motion-reduce:animate-none"
        />
      )}
      <Watermark large={large} />
    </div>
  );
}

export function Watermark({ large }: { large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute font-serif font-semibold text-cream/75",
        large ? "right-5 bottom-4 text-2xl" : "right-2 bottom-1.5 text-[13px]",
      )}
    >
      Mira.
    </span>
  );
}

/** Empty sample slot (keeps the card height when fewer than 3 samples). */
export function SamplePlaceholder({ className, large }: { className?: string; large?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("relative rounded-md bg-inset", className)}>
      <Watermark large={large} />
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate text-[15px] font-bold tabular-nums">{value}</dd>
    </div>
  );
}
