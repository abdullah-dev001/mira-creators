import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/toast-context";
import type { ProjectRow } from "@/features/projects/api";
import { flatRows } from "@/lib/pagination";
import { useAdminInvoices, useBilling, useSaveBilling, type Billing } from "../api";
import { n, pkr } from "../format";
import { InvoicesPanel } from "./InvoicesPanel";
import { PayoutsPanel } from "./PayoutsPanel";

/** Admin → Invoices & payouts. */
export function MoneyPage() {
  // The tab lives in the URL so links like Today → "Creator payouts due" open the right one.
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "payouts" ? "payouts" : "invoices";
  const setTab = (v: string) => setParams({ tab: v }, { replace: true });
  return (
    <>
      <h1 className="mb-4 text-h2">Invoices & payouts</h1>
      <Tabs
        label="Money sections"
        value={tab}
        onValueChange={setTab}
        tabs={[
          { value: "invoices", label: "Invoices", content: <InvoicesPanel /> },
          { value: "payouts", label: "Payouts", content: <PayoutsPanel /> },
        ]}
      />
    </>
  );
}

/** Project → Money: its invoices, payouts and Mira's margin (= Mira fee on issued invoices). */
export function ProjectMoneyTab({ project }: { project: ProjectRow }) {
  const issued = useAdminInvoices({ status: "all", brandId: "", projectId: project.id });
  const rows = flatRows(issued.data).filter((i) => i.status !== "draft" && i.status !== "void");
  const sum = (k: "total" | "amount_paid" | "agency_fee" | "creator_fees_total") =>
    rows.reduce((s, i) => s + n(i[k]), 0);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Invoiced" value={pkr(sum("total"))} />
        <StatCard label="Received" value={pkr(sum("amount_paid"))} />
        <StatCard label="Creator fees billed" value={pkr(sum("creator_fees_total"))} />
        <StatCard label="Margin (Mira fee)" value={pkr(sum("agency_fee"))} />
      </div>
      {issued.hasNextPage && (
        <p className="text-xs text-muted">Totals cover the invoices loaded below.</p>
      )}
      <section className="space-y-2">
        <h2 className="font-sans text-base font-bold tracking-body">Invoices</h2>
        <InvoicesPanel projectId={project.id} brandId={project.brand_id} />
      </section>
      <section className="space-y-2">
        <h2 className="font-sans text-base font-bold tracking-body">Creator payouts</h2>
        <PayoutsPanel projectId={project.id} />
      </section>
    </div>
  );
}

const BILLING_FIELDS: [keyof Billing, string][] = [
  ["bank_name", "Bank"],
  ["account_title", "Account title"],
  ["account_number", "Account number"],
  ["iban", "IBAN"],
  ["jazzcash_number", "JazzCash number"],
  ["jazzcash_title", "JazzCash account name"],
  ["easypaisa_number", "EasyPaisa number"],
];

/** Settings → Billing: bank/JazzCash details copied onto each invoice when it is issued. */
export function BillingSettings() {
  const billing = useBilling();
  if (billing.isPending) return <Skeleton className="h-64" />;
  if (billing.isError)
    return <p className="text-sm text-danger">Could not load billing details.</p>;
  return <BillingForm initial={billing.data} />;
}

function BillingForm({ initial }: { initial: Billing }) {
  const save = useSaveBilling();
  const toast = useToast();
  const [v, setV] = useState<Billing>(initial);
  const set = (k: keyof Billing) => (value: string) => setV((x) => ({ ...x, [k]: value }));
  return (
    <Card variant="surface" className="max-w-2xl space-y-4">
      <div>
        <h2 className="font-sans text-base font-bold tracking-body">Billing details</h2>
        <p className="text-sm text-muted">
          Shown on invoices under “How to pay”. Each invoice keeps the details it was issued with.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {BILLING_FIELDS.map(([k, label]) => (
          <Field key={k} label={label}>
            {(c) => (
              <Input
                {...c}
                maxLength={120}
                value={v[k] ?? ""}
                onChange={(e) => set(k)(e.target.value)}
              />
            )}
          </Field>
        ))}
      </div>
      <Field label="Payment note" hint="e.g. 50% advance before creators are confirmed.">
        {(c) => (
          <Textarea
            {...c}
            rows={2}
            maxLength={500}
            value={v.payment_note ?? ""}
            onChange={(e) => set("payment_note")(e.target.value)}
          />
        )}
      </Field>
      <Button
        variant="solid"
        loading={save.isPending}
        onClick={() =>
          save.mutate(
            Object.fromEntries(Object.entries(v).map(([k, x]) => [k, (x ?? "").trim()])) as Billing,
            {
              onSuccess: () => toast("Billing details saved", "success"),
              onError: () => toast("Could not save.", "danger"),
            },
          )
        }
      >
        Save
      </Button>
    </Card>
  );
}
