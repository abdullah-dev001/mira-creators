import type { ReactNode } from "react";
import { Select } from "@/components/ui/Select";
import { statusLabel } from "@/components/ui/status";

/** Links built from submitted data: new tab, no referrer, no SEO credit. */
export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="font-semibold break-all text-accent underline underline-offset-2"
    >
      {children}
    </a>
  );
}

/** Label + value row. Values are plain text (React escapes them). */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** Submitted free text: kept as typed, line breaks included, never parsed as HTML. */
export function PlainText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p className="rounded-md bg-inset p-3 text-sm leading-relaxed break-words whitespace-pre-wrap">
      {children}
    </p>
  );
}

export function StatusFilter<S extends string>({
  label,
  statuses,
  value,
  onChange,
}: {
  label: string;
  statuses: S[];
  value: S | "all";
  onChange: (value: S | "all") => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted">
      <span className="shrink-0">{label}</span>
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value as S | "all")}
        className="sm:w-48"
      >
        <option value="all">All</option>
        {statuses.map((s) => (
          <option key={s} value={s}>
            {statusLabel(s)}
          </option>
        ))}
      </Select>
    </label>
  );
}
