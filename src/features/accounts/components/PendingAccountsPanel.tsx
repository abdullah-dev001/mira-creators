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
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { ResponsiveList, type Column } from "@/components/ui/ResponsiveList";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { BrandPicker } from "@/features/brands/components/BrandPicker";
import { CITIES } from "@/features/creators/api";
import { CreatorPicker } from "@/features/creators/components/CreatorPicker";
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
          <ConfirmButton
            title={`Reject ${a.full_name || a.email}?`}
            description="Their account is suspended: they cannot use the app. You can reactivate it later from the brand or creator."
            confirmLabel="Reject"
            errorText="Could not reject. Try again."
            onConfirm={() => reject.mutateAsync(a.id).then(() => toast("Account rejected", "default"))}
            trigger={
              <Button variant="quiet" size="sm">
                Reject
              </Button>
            }
          />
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
        // Close only once it worked; on an error the choices stay for another try.
        onSuccess: () => {
          toast("Account approved", "success");
          onDone();
        },
        onError: () => setError("Could not approve. Try again."),
      },
    );
  };

  return (
    <div className="space-y-4">
      {isBrand ? (
        <Field
          label="Brand"
          hint="No brand yet? Create it under Brands & leads first."
          error={error ?? undefined}
        >
          {(c) => <BrandPicker {...c} inline value={brandId} onChange={(id) => setBrandId(id)} />}
        </Field>
      ) : (
        <>
          <Field label="Creator profile">
            {(c) => (
              <CreatorPicker
                {...c}
                inline
                unlinked
                fixed={[{ id: "new", label: "Create a new creator profile" }]}
                value={creatorId}
                onChange={(id) => setCreatorId(id || "new")}
              />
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
      {!isBrand && error && <FieldError>{error}</FieldError>}
      <Button variant="solid" fullWidth loading={approve.isPending} onClick={submit}>
        Approve
      </Button>
    </div>
  );
}
