import { cn } from "@/lib/cn";

type Props = {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function Switch({ label, checked, onCheckedChange, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-text disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex h-6 w-10 items-center rounded-full p-0.5 transition-colors",
          checked ? "bg-primary" : "bg-track",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full transition-transform motion-reduce:transition-none",
            checked ? "translate-x-4 bg-primary-fg" : "bg-muted",
          )}
        />
      </span>
      {label}
    </button>
  );
}
