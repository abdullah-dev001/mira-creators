import { FileUp, Paperclip } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { useMoneyFileUrl } from "../api";
import { INVOICE_STATUS, PAYOUT_STATUS, type InvoiceStatus, type PayoutStatus } from "../format";

export const InvoiceBadge = ({ status, overdue }: { status: InvoiceStatus; overdue?: boolean }) =>
  overdue ? (
    <Badge tone="danger">Overdue</Badge>
  ) : (
    <Badge tone={INVOICE_STATUS[status].tone}>{INVOICE_STATUS[status].label}</Badge>
  );

export const PayoutBadge = ({ status }: { status: PayoutStatus }) => (
  <Badge tone={PAYOUT_STATUS[status].tone}>{PAYOUT_STATUS[status].label}</Badge>
);

/** Void/cancel needs a reason (kept in history); the row is never deleted. */
export function ReasonDialog({
  title,
  description,
  confirm,
  trigger,
  loading,
  onConfirm,
}: {
  title: string;
  description: string;
  confirm: string;
  trigger: ReactNode;
  loading?: boolean;
  onConfirm: (reason: string, close: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const ok = reason.trim().length >= 3;
  return (
    <Dialog
      title={title}
      description={description}
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
    >
      <div className="space-y-4">
        <Field label="Reason" hint="Kept in the history. At least 3 characters.">
          {(c) => (
            <Textarea
              {...c}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <Button
          variant="danger"
          fullWidth
          disabled={!ok}
          loading={loading}
          onClick={() =>
            onConfirm(reason.trim(), () => {
              setOpen(false);
              setReason("");
            })
          }
        >
          {confirm}
        </Button>
      </div>
    </Dialog>
  );
}

/** Optional proof: image (re-encoded, no EXIF) or PDF, ≤ 10 MB. */
export function ProofInput({
  file,
  onChange,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 text-sm hover:bg-inset">
      <FileUp aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 truncate">
        {file ? file.name : "Proof screenshot or PDF (optional, ≤ 10 MB)"}
      </span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

export function ProofLink({ path, label = "Proof" }: { path: string | null; label?: string }) {
  const url = useMoneyFileUrl("payment-proofs", path);
  if (!path) return null;
  return url.data ? (
    <a
      href={url.data}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-accent hover:underline sm:min-h-0"
    >
      <Paperclip aria-hidden="true" className="size-3" /> {label}
    </a>
  ) : (
    <span className="text-xs text-muted">{label}…</span>
  );
}
