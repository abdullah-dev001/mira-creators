import { Store, UserCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { statusLabel } from "@/components/ui/status";
import { useBrand, useUpdateBrand } from "@/features/brands/api";
import { CITIES } from "@/features/creators/api";
import {
  useAcceptApplication,
  useConvertLeadToBrand,
  type CreatorApplication,
  type Lead,
} from "../api";

/** Lead drawer: create a brand from this lead (once) and link it. */
export function ConvertToBrand({ lead }: { lead: Lead }) {
  const convert = useConvertLeadToBrand();
  const toast = useToast();
  if (lead.brand_id) return <LinkedBrand brandId={lead.brand_id} />;
  return (
    <Button
      variant="outline"
      fullWidth
      loading={convert.isPending}
      onClick={() =>
        convert.mutate(lead.id, {
          onSuccess: () => toast(`Brand "${lead.company || lead.name}" created`, "success"),
          onError: () => toast("Could not create the brand. Try again.", "danger"),
        })
      }
    >
      <Store aria-hidden="true" className="size-4" />
      Convert to brand
    </Button>
  );
}

/** After converting: the brand starts as "Lead"; one click makes it Active. */
function LinkedBrand({ brandId }: { brandId: string }) {
  const brand = useBrand(brandId);
  const update = useUpdateBrand(brandId);
  const toast = useToast();
  const status = brand.data?.status;
  return (
    <div className="space-y-2 rounded-md bg-inset p-3 text-sm text-muted">
      <p className="flex items-center gap-2">
        <Store aria-hidden="true" className="size-4" />
        Linked to a brand{status ? ` (${statusLabel(status)})` : ""}. Open it under the Brands tab.
      </p>
      {status && status !== "active" && status !== "ended" && (
        <Button
          variant="outline"
          size="sm"
          loading={update.isPending}
          onClick={() =>
            update.mutate(
              { status: "active" },
              {
                onSuccess: () => toast("Brand set to Active", "success"),
                onError: () => toast("Could not update the brand. Try again.", "danger"),
              },
            )
          }
        >
          Set brand active
        </Button>
      )}
    </div>
  );
}

const cityChoice = (city: string | null) =>
  CITIES.find((c) => c.toLowerCase() === city?.trim().toLowerCase()) ?? "other";

/** Application drawer: create the creator profile (code from the city). No login is created. */
export function AcceptApplication({ application }: { application: CreatorApplication }) {
  const accept = useAcceptApplication();
  const toast = useToast();
  const [city, setCity] = useState(() => cityChoice(application.city));

  if (application.creator_id) {
    return (
      <p className="flex items-center gap-2 rounded-md bg-inset p-3 text-sm text-muted">
        <UserCheck aria-hidden="true" className="size-4" />
        Accepted. Find them under the Creators tab; use "Create login" there when ready.
      </p>
    );
  }
  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <Field
        label="City for the creator code"
        hint="Accepting creates the creator profile, not a login."
      >
        {(c) => (
          <Select {...c} value={city} onChange={(e) => setCity(e.target.value)}>
            {CITIES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="other">
              {application.city ? `${application.city} (code XX)` : "Other (code XX)"}
            </option>
          </Select>
        )}
      </Field>
      <Button
        variant="solid"
        fullWidth
        loading={accept.isPending}
        onClick={() =>
          accept.mutate(
            { id: application.id, city: city === "other" ? null : city },
            {
              onSuccess: () => toast("Creator added", "success"),
              onError: () => toast("Could not accept. Try again.", "danger"),
            },
          )
        }
      >
        <UserCheck aria-hidden="true" className="size-4" />
        Accept as creator
      </Button>
    </div>
  );
}
