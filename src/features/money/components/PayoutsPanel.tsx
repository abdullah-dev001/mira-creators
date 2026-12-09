import { AlertTriangle, CreditCard, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { LoadMore } from "@/components/ui/LoadMore";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import { useToast } from "@/components/ui/toast-context";
import { CreatorPicker } from "@/features/creators/components/CreatorPicker";
import { formatDate } from "@/lib/format";
import { flatRows } from "@/lib/pagination";
import {
  useAdminPayouts,
  useCreatePayout,
  useCreatorPayoutDetails,
  useMarkPayoutPaid,
  usePaidRatio,
  usePayoutTotals,
  useUpdatePayout,
  type PayoutFilters,
  type PayoutListRow,
} from "../api";
import {
  methodLabel,
  parseAmount,
  PAYMENT_METHODS,
  payoutDetails,
  payoutWarning,
  pkr,
  pkToday,
  proofError,
  type PayoutAccount,
} from "../format";
import { PayoutBadge, ProofInput, ProofLink, ReasonDialog } from "./parts";

/** Admin payouts: owed / paid this month, list by due date, mark paid (with the creator's details). */
export function PayoutsPanel({ projectId }: { projectId?: string }) {
  const [status, setStatus] = useState<PayoutFilters["status"]>("open");
  const payouts = useAdminPayouts({ status, projectId: projectId ?? "" });
  const totals = usePayoutTotals();
  const rows = flatRows(payouts.data);
  const columns: Column<PayoutListRow>[] = [
    {
      header: "Creator",
      cell: (p) => (
        <span className="flex min-h-11 flex-col justify-center sm:min-h-0">
          <span className="font-semibold">{p.creators?.code ?? "—"}</span>
          <span className="text-xs text-muted">
            {[p.projects?.brands?.name, p.projects?.title].filter(Boolean).join(" · ") || "—"}
          </span>
        </span>
      ),
    },
    { header: "Amount", cell: (p) => pkr(p.amount), className: "text-right whitespace-nowrap" },
    {
      header: "Due / paid",
      cell: (p) =>
        p.status === "paid" && p.paid_at
          ? `Paid ${formatDate(p.paid_at)}`
          : p.due_date
            ? formatDate(p.due_date)
            : "—",
    },
    {
      header: "Status",
      cell: (p) => (
        <span className="flex flex-wrap items-center gap-2">
          <PayoutBadge status={p.status} />
          {p.status === "cancelled" && <span className="text-xs text-muted">{p.void_reason}</span>}
          <ProofLink path={p.proof_path} />
        </span>
      ),
    },
    { header: "Actions", cell: (p) => <PayoutActions payout={p} />, className: "text-right" },
  ];
  return (
    <div className="space-y-3">
      {!projectId && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <StatCard label="Owed to creators" value={totals.data ? pkr(totals.data.owed) : "—"} />
          <StatCard
            label="Paid this month"
            value={totals.data ? pkr(totals.data.paid_this_month) : "—"}
          />
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as PayoutFilters["status"])}
          className="sm:w-44"
        >
          <option value="open">To pay</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
          <option value="all">All</option>
        </Select>
        {!projectId && (
          <div className="sm:ml-auto">
            <NewPayoutDialog />
          </div>
        )}
      </div>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Payouts"
          rows={rows}
          columns={columns}
          rowKey={(p) => p.id}
          isLoading={payouts.isPending}
          isError={payouts.isError}
          onRetry={() => payouts.refetch()}
          footer={<LoadMore {...payouts} />}
          empty={
            <EmptyState
              icon={CreditCard}
              title={
                status === "open"
                  ? "Nothing to pay. Payouts appear when a creator posts."
                  : "No payouts match."
              }
            />
          }
        />
      </Card>
    </div>
  );
}

function PayoutActions({ payout }: { payout: PayoutListRow }) {
  const update = useUpdatePayout(payout.id);
  const toast = useToast();
  if (payout.status === "cancelled") return null;
  return (
    <div className="flex justify-end gap-1">
      {payout.status !== "paid" && <MarkPaidDialog payout={payout} />}
      <ReasonDialog
        title="Cancel this payout?"
        description="It stays in the history (and on the creator's list as cancelled) but no longer counts as owed or paid."
        confirm="Cancel payout"
        loading={update.isPending}
        trigger={
          <Button variant="quiet" size="sm">
            Cancel
          </Button>
        }
        onConfirm={(reason, close) =>
          update.mutate(
            { status: "cancelled", void_reason: reason },
            {
              onSuccess: () => {
                toast("Payout cancelled", "success");
                close();
              },
              onError: () => toast("Could not cancel.", "danger"),
            },
          )
        }
      />
    </div>
  );
}

function MarkPaidDialog({ payout }: { payout: PayoutListRow }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title={`Pay ${payout.creators?.code ?? "creator"} · ${pkr(payout.amount)}`}
      variant="drawer"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" size="sm">
          Mark paid
        </Button>
      }
    >
      {open && <MarkPaidForm payout={payout} onDone={() => setOpen(false)} />}
    </Dialog>
  );
}

function MarkPaidForm({ payout, onDone }: { payout: PayoutListRow; onDone: () => void }) {
  const details = useCreatorPayoutDetails(payout.creator_id, true);
  const ratio = usePaidRatio(payout.project_id);
  const mark = useMarkPayoutPaid(payout.id);
  const toast = useToast();
  const d = details.data;
  const [method, setMethod] = useState<string>(d?.payout_method ?? "");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(pkToday());
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const chosen = method || d?.payout_method || "";
  const warning = payout.project_id && !ratio.isPending ? payoutWarning(ratio.data) : null;
  const lines = d
    ? payoutDetails(d.payout_method, d.payout_account as PayoutAccount | null, d.legal_name)
    : [];

  return (
    <div className="space-y-4">
      <Card variant="surface" className="space-y-2">
        <h3 className="font-sans text-base font-bold tracking-body">Send to · Mira only</h3>
        {details.isPending ? (
          <Skeleton className="h-20" />
        ) : details.isError ? (
          <p className="text-sm text-danger">Could not load the creator's payout details.</p>
        ) : lines.length === 0 ? (
          <p className="text-sm text-warning">
            No payout details saved for this creator. Ask them to add them under Media kit →
            Private.
          </p>
        ) : (
          <dl className="space-y-1 text-sm">
            {lines.map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-x-3">
                <dt className="w-32 text-muted">{k}</dt>
                <dd className="font-semibold break-all select-all">{v}</dd>
              </div>
            ))}
            {d?.phone && (
              <div className="flex flex-wrap gap-x-3">
                <dt className="w-32 text-muted">Phone</dt>
                <dd className="select-all">{d.phone}</dd>
              </div>
            )}
          </dl>
        )}
      </Card>

      {warning && (
        <p role="alert" className="flex gap-2 rounded-md bg-warning/15 p-3 text-sm text-warning">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{warning} You can still mark it paid.</span>
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Method">
          {(c) => (
            <Select {...c} value={chosen} onChange={(e) => setMethod(e.target.value)}>
              <option value="">Choose…</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {methodLabel(m)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Paid on">
          {(c) => (
            <Input
              {...c}
              type="date"
              max={pkToday()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Reference / transaction ID">
        {(c) => (
          <Input
            {...c}
            maxLength={120}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        )}
      </Field>
      <ProofInput file={proof} onChange={setProof} />
      <p className="text-xs text-muted">
        The creator sees “Paid” with the date, method and the proof if you add one.
      </p>
      <FieldError>{error}</FieldError>
      <Button
        variant="solid"
        fullWidth
        loading={mark.isPending}
        onClick={() => {
          if (!chosen) return setError("Choose how you paid.");
          if (!date) return setError("Pick the date.");
          setError(null);
          mark.mutate(
            { method: chosen, reference: reference.trim() || null, paid_on: date, proof },
            {
              onSuccess: () => {
                toast("Payout marked paid", "success");
                onDone();
              },
              onError: (e) => setError(proofError(e) ?? "Could not mark it paid."),
            },
          );
        }}
      >
        Mark {pkr(payout.amount)} paid
      </Button>
    </div>
  );
}

function NewPayoutDialog() {
  const [open, setOpen] = useState(false);
  const [creator, setCreator] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useCreatePayout();
  const toast = useToast();
  return (
    <Dialog
      title="New payout"
      description="Campaign payouts are created automatically when a creator posts. Use this for anything else."
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline" fullWidth className="sm:w-auto">
          <Plus aria-hidden="true" className="size-4" /> New payout
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Creator">
          {(c) => <CreatorPicker {...c} inline value={creator} onChange={(id) => setCreator(id)} />}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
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
          <Field label="Due date">
            {(c) => (
              <Input {...c} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            )}
          </Field>
        </div>
        <Field label="Note (Mira only)">
          {(c) => (
            <Input {...c} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          )}
        </Field>
        <FieldError>{error}</FieldError>
        <Button
          variant="solid"
          fullWidth
          loading={create.isPending}
          onClick={() => {
            const a = parseAmount(amount);
            if (!creator) return setError("Pick a creator.");
            if (a === null || Number.isNaN(a) || a <= 0)
              return setError("Enter the amount in PKR.");
            setError(null);
            create.mutate(
              { creator_id: creator, amount: a, due_date: due || null, note: note.trim() || null },
              {
                onSuccess: () => {
                  toast("Payout added", "success");
                  setOpen(false);
                  setCreator("");
                  setAmount("");
                  setDue("");
                  setNote("");
                },
                onError: () => toast("Could not add the payout.", "danger"),
              },
            );
          }}
        >
          Add payout
        </Button>
      </div>
    </Dialog>
  );
}
