import { UserCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Chip";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadMore } from "@/components/ui/LoadMore";
import { flatRows } from "@/lib/pagination";
import { Field, FieldError } from "@/components/ui/Field";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { useBrandOptions } from "@/features/brands/api";
import { CITIES, useUnlinkedCreators } from "@/features/creators/api";
import {
  useApproveAccount,
  usePendingAccounts,
  useRejectAccount,
  type PendingAccount,
} from "../api";

export function PendingAccountsPanel() {
  const pending = usePendingAccounts();
  const reject = useRejectAccount();
  const toast = useToast();
  const [approving, setApproving] = useState<PendingAccount | null>(null);

  const columns: Column<PendingAccount>[] = [
    {
      header: "Account",
      cell: (a) => (
        <span className="block min-w-0">
          <span className="block font-semibold">{a.full_name || "No name"}</span>
          <span className="block truncate text-xs text-muted">{a.email}</span>
        </span>
      ),
    },
    { header: "Role", cell: (a) => <Badge>{a.role === "brand" ? "Brand" : "Creator"}</Badge> },
    { header: "Phone", cell: (a) => a.phone ?? "—" },
    { header: "Signed up", cell: (a) => <DateText value={a.created_at} relative /> },
    {
      header: "Actions",
      cell: (a) => (
        <span className="flex justify-end gap-2">
          <Button
            variant="quiet"
            size="sm"
            onClick={() =>
              reject.mutate(a.id, {
                onSuccess: () => toast("Account rejected", "default"),
                onError: () => toast("Could not reject. Try again.", "danger"),
              })
            }
          >
            Reject
          </Button>
          <Button variant="solid" size="sm" onClick={() => setApproving(a)}>
            Approve
          </Button>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        People who signed up themselves. Approve links them to a brand or a creator profile.
      </p>
      <Card variant="surface" className="p-0">
        <ResponsiveList
          label="Pending accounts"
          rows={flatRows(pending.data)}
          columns={columns}
          rowKey={(a) => a.id}
          isLoading={pending.isPending}
          isError={pending.isError}
          onRetry={() => pending.refetch()}
          footer={<LoadMore {...pending} />}
          empty={<EmptyState icon={UserCheck} title="No accounts waiting." />}
        />
      </Card>
      <ApproveDialog account={approving} onClose={() => setApproving(null)} />
    </div>
  );
}

function ApproveDialog({
  account,
  onClose,
}: {
  account: PendingAccount | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={account ? `Approve ${account.full_name || account.email}` : "Approve"}
      open={Boolean(account)}
      onOpenChange={(open) => !open && onClose()}
    >
      {account && <ApproveForm key={account.id} account={account} onDone={onClose} />}
    </Dialog>
  );
}

function ApproveForm({ account, onDone }: { account: PendingAccount; onDone: () => void }) {
  const isBrand = account.role === "brand";
  const brands = useBrandOptions();
  const creators = useUnlinkedCreators(!isBrand);
  const approve = useApproveAccount();
  const toast = useToast();
  const [brandId, setBrandId] = useState("");
  const [creatorId, setCreatorId] = useState("new");
  const [city, setCity] = useState("Lahore");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (isBrand && !brandId) {
      setError("Pick the brand this person belongs to.");
      return;
    }
    approve.mutate(
      {
        userId: account.id,
        brandId: isBrand ? brandId : undefined,
        creatorId: !isBrand && creatorId !== "new" ? creatorId : undefined,
        city: !isBrand && creatorId === "new" && city !== "other" ? city : undefined,
      },
      {
        onSuccess: () => toast("Account approved", "success"),
        onError: () => toast("Could not approve. Try again.", "danger"),
      },
    );
    onDone();
  };

  return (
    <div className="space-y-4">
      {isBrand ? (
        <Field
          label="Brand"
          hint="No brand yet? Create it under Brands & leads first."
          error={error ?? undefined}
        >
          {(c) => (
            <Select
              {...c}
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              disabled={brands.isPending}
            >
              <option value="">{brands.isPending ? "Loading…" : "Choose a brand"}</option>
              {brands.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : (
        <>
          <Field label="Creator profile">
            {(c) => (
              <Select {...c} value={creatorId} onChange={(e) => setCreatorId(e.target.value)}>
                <option value="new">Create a new creator profile</option>
                {creators.data?.map((cr) => (
                  <option key={cr.id} value={cr.id}>
                    Link to {cr.code}
                    {cr.city ? ` (${cr.city})` : ""}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {creatorId === "new" && (
            <Field label="City" hint="Sets the creator code.">
              {(c) => (
                <Select {...c} value={city} onChange={(e) => setCity(e.target.value)}>
                  {CITIES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                  <option value="other">Other (code XX)</option>
                </Select>
              )}
            </Field>
          )}
        </>
      )}
      {(brands.isError || creators.isError) && (
        <FieldError>Could not load the list. Close and try again.</FieldError>
      )}
      <Button variant="solid" fullWidth loading={approve.isPending} onClick={submit}>
        Approve
      </Button>
    </div>
  );
}
