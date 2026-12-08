import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label className={cn("block text-[13px] font-semibold text-text", className)} {...props} />
  );
}

export function FieldError({ className, children, ...props }: ComponentProps<"p">) {
  if (!children) return null;
  return (
    <p role="alert" className={cn("text-[13px] text-danger", className)} {...props}>
      {children}
    </p>
  );
}

type ControlProps = { id: string; "aria-invalid"?: true; "aria-describedby"?: string };

type Props = {
  label: string;
  hint?: string;
  error?: string;
  children: (control: ControlProps) => ReactNode;
};

/** Label above, helper or error below, wired to the control for screen readers. */
export function Field({ label, hint, error, children }: Props) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error || hint ? noteId : undefined,
      })}
      {error ? (
        <FieldError id={noteId}>{error}</FieldError>
      ) : (
        hint && (
          <p id={noteId} className="text-[13px] text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
