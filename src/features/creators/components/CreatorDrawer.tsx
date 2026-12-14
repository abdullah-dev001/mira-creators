import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, KeyRound, Lock, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import { CreateLoginDialog } from "@/features/accounts/components/CreateLoginDialog";
import { AccountStatusButton } from "@/features/accounts/components/AccountStatusButton";
import { ResetPasswordButton } from "@/features/accounts/components/ResetPasswordButton";
import { MessageButton } from "@/features/messages/components/MessageButton";
import { RateCardForm } from "./RateCard";
import {
  CREATOR_STATUSES,
  NICHES,
  PAYOUT_METHODS,
  PLATFORMS,
  TIERS,
  useCreator,
  useSaveCreatorAdmin,
  useSaveCreatorPrivate,
  useUpdateCreator,
  type Creator,
  type CreatorAdmin,
  type CreatorPrivate,
} from "../api";
import {
  creatorAdminSchema,
  creatorPrivateSchema,
  creatorSchema,
  toPrivatePatch,
  type CreatorAdminInput,
  type CreatorAdminValues,
  type CreatorFormInput,
  type CreatorFormValues,
  type CreatorPrivateInput,
  type CreatorPrivateValues,
} from "../schemas";

type Props = { id: string | null; onClose: () => void };

export function CreatorDrawer({ id, onClose }: Props) {
  const q = useCreator(id);
  return (
    <Dialog
      variant="drawer"
      title={q.data ? `Creator ${q.data.creator.code}` : "Creator"}
      open={Boolean(id)}
      onOpenChange={(open) => !open && onClose()}
    >
      {q.isPending ? (
        <div role="status" aria-label="Loading creator" className="space-y-3">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : q.isError ? (
        <EmptyState
          title="Could not load this creator."
          action={
            <Button variant="outline" size="sm" onClick={() => q.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <div key={q.data.creator.id} className="space-y-5">
          <LoginRow creator={q.data.creator} priv={q.data.private} />
          <PublicCard key={`public-${q.data.creator.updated_at}`} creator={q.data.creator} />
          <PrivateCard
            key={`private-${q.data.private?.updated_at ?? "new"}`}
            creatorId={q.data.creator.id}
            priv={q.data.private}
          />
          <RateCardForm
            key={`rates-${q.data.private?.updated_at ?? "new"}`}
            creatorId={q.data.creator.id}
            rateCard={q.data.private?.rate_card ?? null}
          />
          <AdminCard
            key={`admin-${q.data.admin?.updated_at ?? "new"}`}
            creatorId={q.data.creator.id}
            admin={q.data.admin}
          />
        </div>
      )}
    </Dialog>
  );
}

function LoginRow({ creator, priv }: { creator: Creator; priv: CreatorPrivate | null }) {
  if (creator.user_id) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm text-muted">
          <KeyRound aria-hidden="true" className="size-4" /> Has a login
        </p>
        <div className="flex flex-wrap gap-2">
          <MessageButton creatorId={creator.id} />
          <ResetPasswordButton userId={creator.user_id} who={creator.code} />
          <AccountStatusButton userId={creator.user_id} who={creator.code} />
        </div>
      </div>
    );
  }
  return (
    <CreateLoginDialog
      target={{ role: "creator", creatorId: creator.id, code: creator.code }}
      defaults={{ full_name: priv?.legal_name ?? "", email: priv?.email ?? "" }}
      trigger={
        <Button variant="outline" fullWidth>
          <KeyRound aria-hidden="true" className="size-4" />
          Create login
        </Button>
      }
    />
  );
}

function Section({
  icon,
  title,
  note,
  children,
}: {
  icon: ReactNode;
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <Card variant="surface" className="space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 font-sans text-[15px] font-bold">
          {icon}
          {title}
        </h2>
        <p className="text-[13px] text-muted">{note}</p>
      </div>
      {children}
    </Card>
  );
}

function PublicCard({ creator }: { creator: Creator }) {
  const update = useUpdateCreator(creator.id);
  const toast = useToast();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<CreatorFormInput, unknown, CreatorFormValues>({
    resolver: zodResolver(creatorSchema),
    defaultValues: {
      city: creator.city ?? "",
      niches: creator.niches,
      platforms: creator.platforms,
      tier: (creator.tier as CreatorFormInput["tier"]) ?? "",
      follower_range: creator.follower_range ?? "",
      engagement_rate: creator.engagement_rate?.toString() ?? "",
      audience_women_pct: creator.audience_women_pct?.toString() ?? "",
      audience_top_cities: creator.audience_top_cities.join(", "),
      content_styles: creator.content_styles.join(", "),
      vetted: creator.vetted,
      status: creator.status as CreatorFormInput["status"],
    },
  });

  const onSubmit = handleSubmit((v) =>
    update.mutate(v as Parameters<typeof update.mutate>[0], {
      onSuccess: () => toast("Saved", "success"),
      onError: () => toast("Could not save. Try again.", "danger"),
    }),
  );

  return (
    <Section
      icon={<Eye aria-hidden="true" className="size-4" />}
      title="Visible to brands"
      note="Shown to a brand only when this creator is on their shortlist. No name, handle or contact here."
    >
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="City"
            hint="Changing it does not change the code."
            error={errors.city?.message}
          >
            {(c) => <Input {...c} {...register("city")} />}
          </Field>
          <Field label="Status" error={errors.status?.message}>
            {(c) => (
              <Select {...c} {...register("status")}>
                {CREATOR_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <CheckGroup label="Niches" name="niches" options={NICHES} control={control} />
        <CheckGroup label="Platforms" name="platforms" options={PLATFORMS} control={control} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tier" error={errors.tier?.message}>
            {(c) => (
              <Select {...c} {...register("tier")}>
                <option value="">—</option>
                {TIERS.map((t) => (
                  <option key={t} value={t}>
                    {statusLabel(t)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Follower range" hint="e.g. 25k–40k" error={errors.follower_range?.message}>
            {(c) => <Input {...c} {...register("follower_range")} />}
          </Field>
          <Field label="Engagement rate (%)" error={errors.engagement_rate?.message}>
            {(c) => <Input {...c} {...register("engagement_rate")} inputMode="decimal" />}
          </Field>
          <Field label="Audience women (%)" error={errors.audience_women_pct?.message}>
            {(c) => <Input {...c} {...register("audience_women_pct")} inputMode="numeric" />}
          </Field>
        </div>
        <Field
          label="Audience top cities"
          hint="Separate with commas"
          error={errors.audience_top_cities?.message}
        >
          {(c) => <Input {...c} {...register("audience_top_cities")} />}
        </Field>
        <Field
          label="Content styles"
          hint="Separate with commas"
          error={errors.content_styles?.message}
        >
          {(c) => <Input {...c} {...register("content_styles")} />}
        </Field>
        <Controller
          control={control}
          name="vetted"
          render={({ field }) => (
            <Switch label="Vetted by Mira" checked={field.value} onCheckedChange={field.onChange} />
          )}
        />
        <Button
          type="submit"
          variant="solid"
          fullWidth
          loading={update.isPending}
          disabled={!isDirty}
        >
          Save
        </Button>
      </form>
    </Section>
  );
}

function CheckGroup({
  label,
  name,
  options,
  control,
}: {
  label: string;
  name: "niches" | "platforms";
  options: string[];
  control: ReturnType<typeof useForm<CreatorFormInput, unknown, CreatorFormValues>>["control"];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const value = field.value as string[];
        return (
          <fieldset className="space-y-1">
            <legend className="text-[13px] font-semibold text-text">{label}</legend>
            <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
              {options.map((o) => (
                <Checkbox
                  key={o}
                  label={statusLabel(o)}
                  checked={value.includes(o)}
                  onChange={(e) =>
                    field.onChange(e.target.checked ? [...value, o] : value.filter((v) => v !== o))
                  }
                />
              ))}
            </div>
          </fieldset>
        );
      }}
    />
  );
}

const followersOf = (p: CreatorPrivate | null, key: string) => {
  const f = p?.followers_exact as Record<string, number> | null | undefined;
  return f?.[key]?.toString() ?? "";
};
const payoutOf = (p: CreatorPrivate | null, key: string) => {
  const a = p?.payout_account as Record<string, string> | null | undefined;
  return a?.[key] ?? "";
};

function PrivateCard({ creatorId, priv }: { creatorId: string; priv: CreatorPrivate | null }) {
  const save = useSaveCreatorPrivate(creatorId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<CreatorPrivateInput, unknown, CreatorPrivateValues>({
    resolver: zodResolver(creatorPrivateSchema),
    defaultValues: {
      legal_name: priv?.legal_name ?? "",
      instagram_handle: priv?.instagram_handle ?? "",
      tiktok_handle: priv?.tiktok_handle ?? "",
      youtube_url: priv?.youtube_url ?? "",
      followers_instagram: followersOf(priv, "instagram"),
      followers_tiktok: followersOf(priv, "tiktok"),
      followers_youtube: followersOf(priv, "youtube"),
      phone: priv?.phone ?? "",
      email: priv?.email ?? "",
      payout_method: (priv?.payout_method as CreatorPrivateInput["payout_method"]) ?? "",
      payout_title: payoutOf(priv, "account_title"),
      payout_number: payoutOf(priv, "account_number"),
      payout_bank: payoutOf(priv, "bank_name"),
      cnic_last4: priv?.cnic_last4 ?? "",
    },
  });

  const onSubmit = handleSubmit((v) =>
    save.mutate(toPrivatePatch(v), {
      onSuccess: () => toast("Private details saved", "success"),
      onError: () => toast("Could not save. Try again.", "danger"),
    }),
  );

  return (
    <Section
      icon={<Lock aria-hidden="true" className="size-4" />}
      title="Private — admin only"
      note="Never shown to brands. The creator can read this card and edit only contact and payout."
    >
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <Field label="Legal name" error={errors.legal_name?.message}>
          {(c) => <Input {...c} {...register("legal_name")} autoComplete="off" />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone / WhatsApp" error={errors.phone?.message}>
            {(c) => (
              <Input {...c} {...register("phone")} type="tel" inputMode="tel" autoComplete="off" />
            )}
          </Field>
          <Field label="Email" error={errors.email?.message}>
            {(c) => (
              <Input
                {...c}
                {...register("email")}
                type="email"
                inputMode="email"
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Instagram handle" error={errors.instagram_handle?.message}>
            {(c) => <Input {...c} {...register("instagram_handle")} autoComplete="off" />}
          </Field>
          <Field label="TikTok handle" error={errors.tiktok_handle?.message}>
            {(c) => <Input {...c} {...register("tiktok_handle")} autoComplete="off" />}
          </Field>
        </div>
        <Field label="YouTube link" error={errors.youtube_url?.message}>
          {(c) => <Input {...c} {...register("youtube_url")} type="url" placeholder="https://" />}
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="IG followers" error={errors.followers_instagram?.message}>
            {(c) => <Input {...c} {...register("followers_instagram")} inputMode="numeric" />}
          </Field>
          <Field label="TikTok" error={errors.followers_tiktok?.message}>
            {(c) => <Input {...c} {...register("followers_tiktok")} inputMode="numeric" />}
          </Field>
          <Field label="YouTube" error={errors.followers_youtube?.message}>
            {(c) => <Input {...c} {...register("followers_youtube")} inputMode="numeric" />}
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Payout method" error={errors.payout_method?.message}>
            {(c) => (
              <Select {...c} {...register("payout_method")}>
                <option value="">—</option>
                {PAYOUT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m === "jazzcash"
                      ? "JazzCash"
                      : m === "easypaisa"
                        ? "Easypaisa"
                        : statusLabel(m)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Account title" error={errors.payout_title?.message}>
            {(c) => <Input {...c} {...register("payout_title")} autoComplete="off" />}
          </Field>
          <Field label="Account / IBAN / number" error={errors.payout_number?.message}>
            {(c) => <Input {...c} {...register("payout_number")} autoComplete="off" />}
          </Field>
          <Field label="Bank" error={errors.payout_bank?.message}>
            {(c) => <Input {...c} {...register("payout_bank")} autoComplete="off" />}
          </Field>
          <Field label="CNIC last 4" error={errors.cnic_last4?.message}>
            {(c) => <Input {...c} {...register("cnic_last4")} inputMode="numeric" maxLength={4} />}
          </Field>
        </div>
        {!priv && <Badge tone="warning">Not saved yet</Badge>}
        <Button
          type="submit"
          variant="solid"
          fullWidth
          loading={save.isPending}
          disabled={Boolean(priv) && !isDirty}
        >
          Save private details
        </Button>
      </form>
    </Section>
  );
}

function AdminCard({ creatorId, admin }: { creatorId: string; admin: CreatorAdmin | null }) {
  const save = useSaveCreatorAdmin(creatorId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<CreatorAdminInput, unknown, CreatorAdminValues>({
    resolver: zodResolver(creatorAdminSchema),
    defaultValues: {
      rating: (admin?.rating?.toString() as CreatorAdminInput["rating"]) ?? "",
      admin_notes: admin?.admin_notes ?? "",
    },
  });

  const onSubmit = handleSubmit((v) =>
    save.mutate(v, {
      onSuccess: () => toast("Notes saved", "success"),
      onError: () => toast("Could not save. Try again.", "danger"),
    }),
  );

  return (
    <Section
      icon={<ShieldCheck aria-hidden="true" className="size-4" />}
      title="Mira only"
      note="Never shown to brands or to the creator."
    >
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <Field label="Rating" error={errors.rating?.message}>
          {(c) => (
            <Select {...c} {...register("rating")}>
              <option value="">—</option>
              {["1", "2", "3", "4", "5"].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Admin notes" error={errors.admin_notes?.message}>
          {(c) => <Textarea {...c} {...register("admin_notes")} rows={4} maxLength={8000} />}
        </Field>
        <Button
          type="submit"
          variant="solid"
          fullWidth
          loading={save.isPending}
          disabled={!isDirty}
        >
          Save notes
        </Button>
      </form>
    </Section>
  );
}
