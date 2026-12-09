import { zodResolver } from "@hookform/resolvers/zod";
import { Tags } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/toast-context";
import type { Json } from "@/lib/database.types";
import { formatPKR } from "@/lib/format";
import { useSaveCreatorPrivate } from "../api";
import {
  parseRateCard,
  RATE_ITEMS,
  rateCardSchema,
  toRateCard,
  type RateCardInput,
  type RateCardValues,
} from "../rateCard";

const cardTitle = "flex items-center gap-2 font-sans text-[15px] font-bold";

/** Admin (creator drawer): the creator's rates. The creator reads them on "Profile & rates". */
export function RateCardForm({ creatorId, rateCard }: { creatorId: string; rateCard: Json | null }) {
  const current = parseRateCard(rateCard);
  const save = useSaveCreatorPrivate(creatorId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<RateCardInput, unknown, RateCardValues>({
    resolver: zodResolver(rateCardSchema),
    defaultValues: {
      ...Object.fromEntries(RATE_ITEMS.map(([k]) => [k, current[k]?.toString() ?? ""])),
      note: current.note ?? "",
    } as RateCardInput,
  });
  return (
    <Card variant="surface" className="space-y-4">
      <div className="space-y-1">
        <h2 className={cardTitle}>
          <Tags aria-hidden="true" className="size-4" />
          Rate card
        </h2>
        <p className="text-[13px] text-muted">
          What Mira pays this creator per piece (PKR). The creator can read it, not change it.
          Brands never see it.
        </p>
      </div>
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          save.mutate(
            { rate_card: toRateCard(v) as Json },
            {
              onSuccess: () => toast("Rate card saved", "success"),
              onError: () => toast("Could not save. Try again.", "danger"),
            },
          ),
        )}
      >
        <div className="grid grid-cols-2 gap-3">
          {RATE_ITEMS.map(([key, label]) => (
            <Field key={key} label={label} error={errors[key]?.message}>
              {(c) => <Input {...c} {...register(key)} inputMode="numeric" placeholder="PKR" />}
            </Field>
          ))}
        </div>
        <Field label="Note (optional)" error={errors.note?.message}>
          {(c) => <Input {...c} {...register("note")} maxLength={300} />}
        </Field>
        <Button type="submit" variant="solid" fullWidth loading={save.isPending} disabled={!isDirty}>
          Save rate card
        </Button>
      </form>
    </Card>
  );
}

/** Creator ("Profile & rates"): read-only rates. */
export function RateCardView({ rateCard }: { rateCard: Json | null | undefined }) {
  const rates = parseRateCard(rateCard);
  const rows = RATE_ITEMS.filter(([k]) => rates[k] !== undefined);
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className="font-sans text-base font-bold tracking-body">Your rates</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">
          Mira has not set your rates yet. Message Mira if you want to discuss them.
        </p>
      ) : (
        <dl className="divide-y divide-border">
          {rows.map(([key, label]) => (
            <div key={key} className="flex justify-between gap-3 py-2.5 text-sm">
              <dt className="text-muted">{label}</dt>
              <dd className="font-semibold">{formatPKR(rates[key] as number)}</dd>
            </div>
          ))}
        </dl>
      )}
      {rates.note && <p className="text-[13px] text-muted">{rates.note}</p>}
      <p className="text-[13px] text-muted">Set by Mira. Message Mira to change them.</p>
    </Card>
  );
}
