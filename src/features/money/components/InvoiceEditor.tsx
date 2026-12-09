import { FileText, Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, FieldError } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import { useIdentityGuard } from "@/features/projects/components/IdentityGuard";
import { formatDate } from "@/lib/format";
import {
  useCreateInvoicePdf,
  useCreatorLines,
  useDeleteDraft,
  useDeleteItem,
  useInvoice,
  useIssueInvoice,
  useMoneyFileUrl,
  useRecordPayment,
  useSaveItem,
  useUpdateInvoice,
  useVoidInvoice,
  useVoidPayment,
  type Invoice,
  type InvoiceItem,
  type ItemInput,
  type Payment,
} from "../api";
import {
  isOverdue,
  methodLabel,
  n,
  parseAmount,
  PAYMENT_METHODS,
  pkr,
  pkToday,
  proofError,
  type PaymentMethod,
} from "../format";
import { InvoiceBadge, ProofInput, ProofLink, ReasonDialog } from "./parts";

const cardTitle = "font-sans text-base font-bold tracking-body";
const KIND_LABELS: Record<string, string> = {
  creator_fee: "Creator fee",
  agency_fee: "Mira fee",
  service: "Service",
  expense: "Expense",
  other: "Other",
};

/** Admin invoice drawer body: draft → edit lines/fee/discount → issue; issued → payments, void. */
export function InvoiceEditor({
  id,
  onOpenInvoice,
  onClose,
}: {
  id: string;
  onOpenInvoice: (id: string) => void;
  onClose: () => void;
}) {
  const q = useInvoice(id);
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError) {
    return (
      <EmptyState
        title="Could not load the invoice."
        action={
          <Button variant="outline" size="sm" onClick={() => q.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }
  const { invoice, items, payments } = q.data;
  const draft = invoice.status === "draft";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <InvoiceBadge status={invoice.status} overdue={isOverdue(invoice)} />
        <span className="text-sm text-muted">
          {[invoice.brands?.name, invoice.projects?.title].filter(Boolean).join(" · ")}
        </span>
      </div>
      {invoice.status === "void" && (
        <p className="text-sm text-muted">Void: {invoice.void_reason}</p>
      )}
      <Lines invoice={invoice} items={items} />
      <Totals invoice={invoice} />
      {draft ? (
        <DraftSettings key={invoice.updated_at} invoice={invoice} onDeleted={onClose} />
      ) : (
        <>
          <PdfCard invoice={invoice} />
          <Payments invoice={invoice} payments={payments} />
          {invoice.internal_notes && (
            <Card variant="surface" className="space-y-1">
              <h3 className={cardTitle}>Internal notes · Mira only</h3>
              <p className="text-sm whitespace-pre-line">{invoice.internal_notes}</p>
            </Card>
          )}
          {invoice.status !== "void" && <VoidCard invoice={invoice} onReplaced={onOpenInvoice} />}
        </>
      )}
    </div>
  );
}

function Lines({ invoice, items }: { invoice: Invoice; items: InvoiceItem[] }) {
  const draft = invoice.status === "draft";
  const remove = useDeleteItem(invoice.id);
  const creatorLines = useCreatorLines(invoice.id);
  const toast = useToast();
  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={cardTitle}>Lines</h3>
        {draft && invoice.project_id && (
          <div className="flex flex-wrap gap-2">
            {[false, true].map((single) => (
              <Button
                key={String(single)}
                variant="outline"
                size="sm"
                loading={creatorLines.isPending && creatorLines.variables === single}
                onClick={() =>
                  creatorLines.mutate(single, {
                    onSuccess: (count) =>
                      toast(
                        count
                          ? `${count} line${count === 1 ? "" : "s"} added`
                          : "No contracted creators with a fee to add.",
                        count ? "success" : "default",
                      ),
                    onError: () => toast("Could not add creator lines.", "danger"),
                  })
                }
              >
                {single ? "One total line" : "Line per creator"}
              </Button>
            ))}
          </div>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">No lines yet.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {items.map((it) => (
            <li key={it.id} className="flex items-start justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block">{it.description}</span>
                <span className="block text-xs text-muted">
                  {KIND_LABELS[it.kind]}
                  {n(it.qty) !== 1 && ` · ${n(it.qty)} × ${pkr(it.unit_price)}`}
                  {it.kind === "agency_fee" && " · computed"}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <span className="tabular-nums">{pkr(it.amount)}</span>
                {draft && it.kind !== "agency_fee" && (
                  <Button
                    variant="quiet"
                    size="sm"
                    aria-label={`Remove ${it.description}`}
                    onClick={() =>
                      remove.mutate(it.id, {
                        onError: () => toast("Could not remove the line.", "danger"),
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {draft && <AddLine invoiceId={invoice.id} projectId={invoice.project_id} />}
    </Card>
  );
}

function AddLine({ invoiceId, projectId }: { invoiceId: string; projectId: string | null }) {
  const save = useSaveItem(invoiceId);
  const toast = useToast();
  const identity = useIdentityGuard(projectId);
  const [kind, setKind] = useState<ItemInput["kind"]>("service");
  const [description, setDescription] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const unit = parseAmount(price);
    const count = Number(qty);
    if (!description.trim()) return setError("Add a description.");
    if (unit === null || Number.isNaN(unit)) return setError("Enter the price in PKR.");
    if (!(count > 0) || !/^\d{1,6}(\.\d{1,2})?$/.test(qty.trim()))
      return setError("Quantity must be above 0.");
    setError(null);
    identity.guard([description], () =>
      save.mutate(
        { values: { kind, description: description.trim(), qty: count, unit_price: unit } },
        {
          onSuccess: () => {
            setDescription("");
            setPrice("");
            setQty("1");
          },
          onError: () => toast("Could not add the line.", "danger"),
        },
      ),
    );
  };
  return (
    <div className="space-y-2 rounded-md border border-dashed border-border p-3">
      {identity.dialog}
      <div className="grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)_72px_140px]">
        <Select
          aria-label="Kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as ItemInput["kind"])}
        >
          <option value="service">Service</option>
          <option value="creator_fee">Creator fee</option>
          <option value="expense">Expense</option>
          <option value="other">Other</option>
        </Select>
        <Input
          aria-label="Description"
          placeholder="Description (no creator names)"
          maxLength={200}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Input
          aria-label="Quantity"
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
        <Input
          aria-label="Price (PKR)"
          placeholder="Price (PKR)"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>
      <FieldError>{error}</FieldError>
      <Button variant="outline" size="sm" loading={save.isPending} onClick={submit}>
        <Plus aria-hidden="true" className="size-4" /> Add line
      </Button>
    </div>
  );
}

function Totals({ invoice: i }: { invoice: Invoice }) {
  return (
    <Card variant="surface">
      <dl className="ml-auto max-w-xs space-y-1 text-sm">
        {(
          [
            ["Creator fees", pkr(i.creator_fees_total)],
            [
              i.agency_fee_override !== null
                ? "Mira fee (override)"
                : `Mira fee (${n(i.agency_fee_pct)}%, min ${pkr(i.agency_fee_min)})`,
              pkr(i.agency_fee),
            ],
            ...(n(i.other_total) > 0 ? [["Other", pkr(i.other_total)]] : []),
            ...(n(i.discount) > 0 ? [["Discount", `− ${pkr(i.discount)}`]] : []),
          ] as [string, string][]
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-muted">{k}</dt>
            <dd className="tabular-nums">{v}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-border pt-2 font-serif text-xl">
          <dt>Total</dt>
          <dd className="tabular-nums">{pkr(i.total)}</dd>
        </div>
        {i.status !== "draft" && (
          <>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Paid</dt>
              <dd className="tabular-nums">{pkr(i.amount_paid)}</dd>
            </div>
            <div className="flex justify-between gap-4 font-semibold">
              <dt>Balance</dt>
              <dd className="tabular-nums">
                {pkr(i.status === "void" ? 0 : n(i.total) - n(i.amount_paid))}
              </dd>
            </div>
          </>
        )}
      </dl>
      {i.agency_fee_override !== null && (
        <p className="mt-2 text-xs text-muted">
          Override reason (Mira only): {i.agency_fee_override_reason}
        </p>
      )}
    </Card>
  );
}

function DraftSettings({ invoice, onDeleted }: { invoice: Invoice; onDeleted: () => void }) {
  const update = useUpdateInvoice(invoice.id);
  const remove = useDeleteDraft();
  const toast = useToast();
  const [discount, setDiscount] = useState(n(invoice.discount) ? String(n(invoice.discount)) : "");
  const [override, setOverride] = useState(
    invoice.agency_fee_override !== null ? String(n(invoice.agency_fee_override)) : "",
  );
  const [reason, setReason] = useState(invoice.agency_fee_override_reason ?? "");
  const [notes, setNotes] = useState(invoice.notes ?? "");
  const [internal, setInternal] = useState(invoice.internal_notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const d = parseAmount(discount);
    const o = parseAmount(override);
    if (Number.isNaN(d) || Number.isNaN(o)) return setError("Amounts must be in PKR, e.g. 20,000.");
    if (o !== null && reason.trim().length < 3)
      return setError("Give a reason for the Mira fee override.");
    setError(null);
    update.mutate(
      {
        discount: d ?? 0,
        agency_fee_override: o,
        agency_fee_override_reason: o === null ? null : reason.trim(),
        notes: notes.trim() || null,
        internal_notes: internal.trim() || null,
      },
      {
        onSuccess: () => toast("Invoice saved", "success"),
        onError: (e) =>
          toast(
            /discount/i.test(e.message)
              ? "The discount is larger than the invoice."
              : "Could not save. Try again.",
            "danger",
          ),
      },
    );
  };

  return (
    <Card variant="surface" className="space-y-4">
      <h3 className={cardTitle}>Settings</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Discount (PKR)">
          {(c) => (
            <Input
              {...c}
              inputMode="decimal"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          )}
        </Field>
        <Field label="Mira fee override (PKR)" hint="Leave empty for 20% / min PKR 20,000.">
          {(c) => (
            <Input
              {...c}
              inputMode="decimal"
              value={override}
              onChange={(e) => setOverride(e.target.value)}
            />
          )}
        </Field>
      </div>
      {override.trim() && (
        <Field label="Override reason (Mira only)">
          {(c) => (
            <Input
              {...c}
              maxLength={500}
              placeholder="e.g. launch offer: fee fixed at minimum"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
      )}
      <Field label="Notes on the invoice" hint="The brand sees these.">
        {(c) => (
          <Textarea
            {...c}
            rows={2}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        )}
      </Field>
      <Field label="Internal notes (Mira only)">
        {(c) => (
          <Textarea
            {...c}
            rows={2}
            maxLength={4000}
            value={internal}
            onChange={(e) => setInternal(e.target.value)}
          />
        )}
      </Field>
      <FieldError>{error}</FieldError>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button variant="outline" loading={update.isPending} onClick={save}>
          Save
        </Button>
        <IssueDialog invoice={invoice} />
        <ConfirmButton
          trigger={
            <Button variant="danger" className="sm:ml-auto">
              <Trash2 aria-hidden="true" className="size-4" /> Delete draft
            </Button>
          }
          title="Delete this draft invoice?"
          description="The draft and its lines are deleted for good."
          confirmLabel="Delete draft"
          errorText="Could not delete the draft."
          onConfirm={() =>
            remove.mutateAsync(invoice.id).then(() => {
              toast("Draft deleted", "success");
              onDeleted();
            })
          }
        />
      </div>
    </Card>
  );
}

function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function IssueDialog({ invoice }: { invoice: Invoice }) {
  const [open, setOpen] = useState(false);
  const today = pkToday();
  const [issue, setIssue] = useState(today);
  const [due, setDue] = useState(addDays(today, 7));
  const issueInvoice = useIssueInvoice(invoice.id);
  const toast = useToast();
  return (
    <Dialog
      title="Issue this invoice?"
      description="It gets the next number and is locked. Changes after this need void + new invoice. The brand sees it at once."
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" disabled={n(invoice.total) <= 0}>
          <Send aria-hidden="true" className="size-4" /> Issue
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Issue date">
            {(c) => (
              <Input {...c} type="date" value={issue} onChange={(e) => setIssue(e.target.value)} />
            )}
          </Field>
          <Field label="Due date">
            {(c) => (
              <Input
                {...c}
                type="date"
                min={issue}
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            )}
          </Field>
        </div>
        <p className="text-sm">
          Total <b className="font-semibold">{pkr(invoice.total)}</b> (creator fees{" "}
          {pkr(invoice.creator_fees_total)} + Mira fee {pkr(invoice.agency_fee)}).
        </p>
        <Button
          variant="solid"
          fullWidth
          disabled={!issue || !due || due < issue}
          loading={issueInvoice.isPending}
          onClick={() =>
            issueInvoice.mutate(
              { issue_date: issue, due_date: due },
              {
                onSuccess: (r) => {
                  toast(
                    r.pdf
                      ? `Issued ${r.number}`
                      : `Issued ${r.number}. The PDF failed: use "Create PDF".`,
                    r.pdf ? "success" : "default",
                  );
                  setOpen(false);
                },
                onError: () => toast("Could not issue. Nothing changed.", "danger"),
              },
            )
          }
        >
          Issue invoice
        </Button>
      </div>
    </Dialog>
  );
}

function PdfCard({ invoice }: { invoice: Invoice }) {
  const url = useMoneyFileUrl("invoices", invoice.pdf_path);
  const create = useCreateInvoicePdf(invoice.id);
  const toast = useToast();
  return (
    <Card variant="surface" className="flex flex-wrap items-center justify-between gap-3">
      <div className="text-sm">
        <p className="font-semibold">{invoice.number}</p>
        <p className="text-muted">
          {invoice.issue_date && `Issued ${formatDate(invoice.issue_date)}`}
          {invoice.due_date && ` · Due ${formatDate(invoice.due_date)}`}
        </p>
      </div>
      {invoice.pdf_path ? (
        <a
          href={url.data}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!url.data}
          className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-semibold hover:bg-inset"
        >
          <FileText aria-hidden="true" className="size-4" /> Open PDF
        </a>
      ) : (
        <Button
          variant="outline"
          loading={create.isPending}
          onClick={() =>
            create.mutate(undefined, {
              onSuccess: () => toast("PDF stored", "success"),
              onError: () => toast("Could not create the PDF.", "danger"),
            })
          }
        >
          Create PDF
        </Button>
      )}
    </Card>
  );
}

function Payments({ invoice, payments }: { invoice: Invoice; payments: Payment[] }) {
  const voidPayment = useVoidPayment(invoice.id);
  const toast = useToast();
  const open = invoice.status === "sent" || invoice.status === "partially_paid";
  return (
    <Card variant="surface" className="space-y-3">
      <h3 className={cardTitle}>Payments</h3>
      {payments.length === 0 ? (
        <p className="text-sm text-muted">No payments yet.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {payments.map((p) => (
            <li key={p.id} className={`space-y-1 py-2.5 ${p.voided_at ? "text-muted" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <span className={p.voided_at ? "line-through" : ""}>
                  {formatDate(p.received_at)} · {methodLabel(p.method)}
                  {p.reference && ` · ${p.reference}`}
                </span>
                <span className={`tabular-nums ${p.voided_at ? "line-through" : ""}`}>
                  {pkr(p.amount)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {p.voided_at ? <Badge tone="muted">Void: {p.void_reason}</Badge> : null}
                <ProofLink path={p.proof_path} />
                {p.note && <span className="text-xs text-muted">{p.note}</span>}
                {!p.voided_at && invoice.status !== "void" && (
                  <ReasonDialog
                    title="Void this payment?"
                    description="It stays in the history but no longer counts towards the invoice."
                    confirm="Void payment"
                    loading={voidPayment.isPending}
                    trigger={
                      <Button variant="quiet" size="sm">
                        Void
                      </Button>
                    }
                    onConfirm={(reason, close) =>
                      voidPayment.mutate(
                        { id: p.id, reason },
                        {
                          onSuccess: () => {
                            toast("Payment voided", "success");
                            close();
                          },
                          onError: () => toast("Could not void.", "danger"),
                        },
                      )
                    }
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {open && <RecordPayment invoice={invoice} />}
    </Card>
  );
}

function RecordPayment({ invoice }: { invoice: Invoice }) {
  const balance = n(invoice.total) - n(invoice.amount_paid);
  const record = useRecordPayment(invoice.id);
  const toast = useToast();
  const [amount, setAmount] = useState(String(balance));
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(pkToday());
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submit = () => {
    const a = parseAmount(amount);
    if (a === null || Number.isNaN(a) || a <= 0) return setError("Enter the amount in PKR.");
    if (a > balance) return setError(`The balance is ${pkr(balance)}.`);
    if (!date) return setError("Pick the date received.");
    setError(null);
    record.mutate(
      {
        amount: a,
        method,
        reference: reference.trim() || null,
        received_at: date,
        note: note.trim() || null,
        proof,
      },
      {
        onSuccess: () => {
          toast("Payment recorded", "success");
          setReference("");
          setNote("");
          setProof(null);
        },
        onError: (e) => setError(proofError(e) ?? "Could not record the payment."),
      },
    );
  };
  return (
    <div className="space-y-3 rounded-md border border-dashed border-border p-3">
      <p className="text-sm font-semibold">Record a payment</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Amount (PKR)">
          {(c) => (
            <Input
              {...c}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          )}
        </Field>
        <Field label="Method">
          {(c) => (
            <Select
              {...c}
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {methodLabel(m)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Received on">
          {(c) => (
            <Input {...c} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          )}
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Reference">
          {(c) => (
            <Input
              {...c}
              maxLength={120}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          )}
        </Field>
        <Field label="Note (Mira only)">
          {(c) => (
            <Input {...c} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          )}
        </Field>
      </div>
      <ProofInput file={proof} onChange={setProof} />
      <FieldError>{error}</FieldError>
      <Button variant="solid" loading={record.isPending} onClick={submit}>
        Record payment
      </Button>
    </div>
  );
}

function VoidCard({ invoice, onReplaced }: { invoice: Invoice; onReplaced: (id: string) => void }) {
  const voidInvoice = useVoidInvoice(invoice.id);
  const toast = useToast();
  const paid = n(invoice.amount_paid) > 0;
  return (
    <Card variant="surface" className="space-y-2">
      <h3 className={cardTitle}>Change this invoice</h3>
      <p className="text-sm text-muted">
        Issued invoices are locked. Void it (kept in history) and, if needed, start a corrected
        copy.
        {paid && " Void its payments first."}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {[true, false].map((replace) => (
          <ReasonDialog
            key={String(replace)}
            title={replace ? "Void and create a new draft?" : "Void this invoice?"}
            description="The brand sees it as void. The number is never reused."
            confirm={replace ? "Void and copy" : "Void invoice"}
            loading={voidInvoice.isPending}
            trigger={
              <Button variant={replace ? "outline" : "danger"} disabled={paid}>
                {replace ? "Void + new draft" : "Void"}
              </Button>
            }
            onConfirm={(reason, close) =>
              voidInvoice.mutate(
                { reason, replace },
                {
                  onSuccess: (newId) => {
                    close();
                    toast(replace ? "Voided. New draft created." : "Invoice voided", "success");
                    if (newId) onReplaced(newId);
                  },
                  onError: () => toast("Could not void.", "danger"),
                },
              )
            }
          />
        ))}
      </div>
    </Card>
  );
}
