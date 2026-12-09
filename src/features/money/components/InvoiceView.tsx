import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { formatDate } from "@/lib/format";
import type { Billing, BrandInvoiceData } from "../api";
import { isOverdue, methodLabel, n, pkr } from "../format";
import { InvoiceBadge } from "./parts";

const cardTitle = "font-sans text-base font-bold tracking-body";

/** Invoice as the brand sees it (brand RPC data only). Creator fees and Mira fee are separate. */
export function InvoiceView({ data, actions }: { data: BrandInvoiceData; actions?: ReactNode }) {
  const { invoice: i, items, payments } = data;
  const billing = (i.billing ?? null) as Billing | null;
  const bank = billing
    ? (
        [
          ["Bank", billing.bank_name],
          ["Account title", billing.account_title],
          ["Account number", billing.account_number],
          ["IBAN", billing.iban],
          [
            "JazzCash",
            [billing.jazzcash_number, billing.jazzcash_title].filter(Boolean).join(" · "),
          ],
          ["EasyPaisa", billing.easypaisa_number],
        ] as [string, string | undefined][]
      ).filter(([, v]) => v && v.trim())
    : [];
  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-h3 sm:text-h2">Invoice {i.number}</h1>
            <InvoiceBadge status={i.status} overdue={isOverdue(i)} />
          </div>
          <p className="text-sm text-muted">
            {[
              i.project_title,
              i.issue_date && `Issued ${formatDate(i.issue_date)}`,
              i.due_date && `Due ${formatDate(i.due_date)}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {i.replaced_by && <p className="text-sm text-muted">Replaced by {i.replaced_by}.</p>}
          {i.replaces && <p className="text-sm text-muted">Replaces {i.replaces}.</p>}
        </div>
        {actions}
      </header>

      <Card variant="surface" className="space-y-3">
        <ul className="divide-y divide-border text-sm">
          {items.map((it) => (
            <li key={it.id} className="flex items-start justify-between gap-4 py-2.5">
              <span className="min-w-0">
                {it.description}
                {n(it.qty) !== 1 && (
                  <span className="block text-xs text-muted">
                    {n(it.qty)} × {pkr(it.unit_price)}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">{pkr(it.amount)}</span>
            </li>
          ))}
        </ul>
        <dl className="ml-auto max-w-xs space-y-1 border-t border-border pt-3 text-sm">
          <Row label="Creator fees" value={pkr(i.creator_fees_total)} />
          <Row label="Mira fee" value={pkr(i.agency_fee)} />
          {n(i.other_total) > 0 && <Row label="Other" value={pkr(i.other_total)} />}
          {n(i.discount) > 0 && <Row label="Discount" value={`− ${pkr(i.discount)}`} />}
          <div className="flex justify-between gap-4 border-t border-border pt-2 font-serif text-xl">
            <dt>Total</dt>
            <dd className="tabular-nums">{pkr(i.total)}</dd>
          </div>
          <Row label="Paid" value={pkr(i.amount_paid)} />
          <Row label="Balance due" value={pkr(i.balance)} strong />
        </dl>
      </Card>

      {payments.length > 0 && (
        <Card variant="surface" className="space-y-2">
          <h2 className={cardTitle}>Payments received</h2>
          <ul className="divide-y divide-border text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-4 py-2">
                <span>
                  {formatDate(p.received_at)} · {methodLabel(p.method)}
                  {p.reference && <span className="text-muted"> · {p.reference}</span>}
                </span>
                <span className="tabular-nums">{pkr(p.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(bank.length > 0 || billing?.payment_note) && i.status !== "paid" && i.status !== "void" && (
        <Card variant="surface" className="space-y-2">
          <h2 className={cardTitle}>How to pay</h2>
          <dl className="space-y-1 text-sm">
            {bank.map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-x-3">
                <dt className="w-32 text-muted">{k}</dt>
                <dd className="break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {billing?.payment_note && <p className="text-sm">{billing.payment_note}</p>}
          <p className="text-[13px] text-muted">Please use {i.number} as the payment reference.</p>
        </Card>
      )}
      {i.notes && (
        <Card variant="surface" className="space-y-1">
          <h2 className={cardTitle}>Notes</h2>
          <p className="text-sm whitespace-pre-line">{i.notes}</p>
        </Card>
      )}
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "font-semibold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
