type Item = { key: string; label: string; value: number };

/**
 * Horizontal bars, no chart library: label and value on one line, bar under it, so it stays
 * readable at 390px. Also a list for screen readers.
 */
export function BarList({
  label,
  items,
  format,
}: {
  label: string;
  items: Item[];
  format: (v: number) => string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-semibold">{i.label}</span>
            <span className="shrink-0 text-muted tabular-nums">{format(i.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-track" aria-hidden="true">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${Math.max(2, (i.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
