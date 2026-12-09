import { ChevronDown, X } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";
import { controlClasses } from "./control-classes";
import { Spinner } from "./Spinner";

export type PickerOption = { id: string; label: string; hint?: string | null };

type Props = {
  /** Selected option id ("" = none). */
  value: string;
  /** Text shown in the closed control for the selected option. */
  selectedLabel: string;
  onChange: (option: PickerOption) => void;
  /** Search text (the parent queries the database with it, debounced). */
  search: string;
  onSearch: (search: string) => void;
  options: PickerOption[];
  /** Fixed options above the results, e.g. "All brands" or "Create new". */
  fixed?: PickerOption[];
  isLoading: boolean;
  isError: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
  onRetry: () => void;
  placeholder?: string;
  /** Results push content down instead of floating (use inside dialogs). */
  inline?: boolean;
  clearable?: boolean;
  onClear?: () => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/**
 * Combobox: type to search in the database, pick with mouse or arrows + Enter, "More results"
 * loads the next keyset page. Works the same with 10 or 10,000 rows.
 */
export function AsyncPicker({
  value,
  selectedLabel,
  onChange,
  search,
  onSearch,
  options,
  fixed = [],
  isLoading,
  isError,
  hasMore,
  loadingMore,
  onMore,
  onRetry,
  placeholder = "Search…",
  inline = false,
  clearable = false,
  onClear,
  disabled,
  className,
  id,
  ...aria
}: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const listId = `${inputId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const all = [...fixed, ...options];

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const pick = (o: PickerOption) => {
    onChange(o);
    onSearch("");
    close();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, all.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      const o = all[active];
      if (o) pick(o);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  return (
    <div
      ref={wrap}
      className={cn("relative", className)}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) close();
      }}
    >
      <div className="relative">
        <input
          id={inputId}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          disabled={disabled}
          className={cn(controlClasses, "h-11 pr-16")}
          placeholder={open || !selectedLabel ? placeholder : undefined}
          value={open ? search : selectedLabel}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            onSearch(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          {...aria}
        />
        <span className="absolute top-0 right-2 flex h-11 items-center gap-1 text-muted">
          {isLoading && open && <Spinner className="size-4" />}
          {clearable && value && !open && (
            <button
              type="button"
              aria-label="Clear"
              className="grid size-7 place-items-center rounded-full hover:bg-inset"
              onClick={() => onClear?.()}
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
          <ChevronDown aria-hidden="true" className="pointer-events-none size-4" />
        </span>
      </div>
      {open && (
        <div
          className={cn(
            "mt-1 overflow-hidden rounded-md border border-border bg-surface shadow-pop",
            inline ? "relative" : "absolute inset-x-0 z-30",
          )}
        >
          <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto py-1">
            {all.map((o, i) => (
              <li
                key={o.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.id === value}
                className={cn(
                  "flex min-h-11 cursor-pointer flex-col justify-center px-3 py-1.5 text-sm",
                  i === active ? "bg-inset" : "hover:bg-inset",
                  o.id === value && "font-semibold",
                )}
                // Keep focus in the input so blur does not close the list first.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
              >
                <span className="text-text">{o.label}</span>
                {o.hint && <span className="text-xs text-muted">{o.hint}</span>}
              </li>
            ))}
            {!isLoading && !isError && options.length === 0 && (
              <li className="px-3 py-2 text-sm text-muted">
                {search.trim() ? "No matches." : "Nothing to pick yet."}
              </li>
            )}
            {isLoading && options.length === 0 && (
              <li className="px-3 py-2 text-sm text-muted">Searching…</li>
            )}
            {isError && (
              <li className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-danger">
                Could not load.
                <Button variant="quiet" size="sm" onClick={onRetry}>
                  Try again
                </Button>
              </li>
            )}
          </ul>
          {hasMore && (
            <div className="border-t border-border p-1.5">
              <Button variant="quiet" size="sm" fullWidth loading={loadingMore} onClick={onMore}>
                More results
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
