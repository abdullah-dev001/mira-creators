import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, IdCard, Lock, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/toast-context";
import { NICHES, PAYOUT_METHODS } from "@/features/creators/api";
import { Detail } from "@/features/leads/components/parts";
import { CopyButton } from "@/features/tasks/components/parts";
import {
  kitUrl,
  useMyCreator,
  useMyMediaKit,
  useMyPrivate,
  useRotateKitToken,
  useSaveMediaKit,
  useSavePrivate,
  useSaveProfileKit,
  type MediaKit,
  type MyCreator,
  type MyPrivate,
} from "../api";
import { cap, engagementText, platformsText } from "../format";
import {
  kitSchema,
  privateSchema,
  profileKitSchema,
  type KitInput,
  type KitValues,
  type PrivateInput,
  type PrivateValues,
  type ProfileKitInput,
  type ProfileKitValues,
} from "../schemas";

const cardTitle = "font-sans text-base font-bold tracking-body";

/** Creator: what brands see, the fields they may edit, the private card and the share link. */
export function MediaKitPage() {
  const creator = useMyCreator();
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">Media kit</h1>
      {creator.isPending ? (
        <div role="status" aria-label="Loading media kit" className="space-y-4">
          <Skeleton className="h-48" />
          <Skeleton className="h-64" />
        </div>
      ) : creator.isError ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load your media kit."
            action={
              <Button variant="outline" size="sm" onClick={() => creator.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : !creator.data ? (
        <Card variant="surface">
          <EmptyState icon={IdCard} title="Mira is still setting up your creator profile." />
        </Card>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <BrandView creator={creator.data} />
            <ProfileKitCard creator={creator.data} />
          </div>
          <div className="space-y-4">
            <ShareCard creatorId={creator.data.id} />
            <PrivateSection creatorId={creator.data.id} />
          </div>
        </div>
      )}
    </>
  );
}

function BrandView({ creator: c }: { creator: MyCreator }) {
  return (
    <Card variant="surface" className="space-y-3">
      <div>
        <h2 className={cardTitle}>What brands see</h2>
        <p className="text-sm text-muted">
          Brands see you as <b className="text-text">Creator {c.code}</b>. Your name, handles and
          contact details stay with Mira.
        </p>
      </div>
      <dl className="divide-y divide-border">
        <Detail label="City">{c.city}</Detail>
        <Detail label="Niches">{c.niches.map(cap).join(", ")}</Detail>
        <Detail label="Content styles">{c.content_styles.map(cap).join(", ")}</Detail>
        <Detail label="Platforms">{platformsText(c.platforms)}</Detail>
        <Detail label="Tier">{c.tier && cap(c.tier)}</Detail>
        <Detail label="Followers">{c.follower_range}</Detail>
        <Detail label="Engagement">{engagementText(c.engagement_rate, true)}</Detail>
        <Detail label="Women">
          {c.audience_women_pct !== null ? `${c.audience_women_pct}%` : null}
        </Detail>
      </dl>
      <p className="text-[13px] text-muted">
        Followers, tier and engagement are checked by Mira. Message Mira to update them.
      </p>
    </Card>
  );
}

function ProfileKitCard({ creator }: { creator: MyCreator }) {
  const save = useSaveProfileKit(creator.id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty },
    reset,
  } = useForm<ProfileKitInput, unknown, ProfileKitValues>({
    resolver: zodResolver(profileKitSchema),
    defaultValues: {
      city: creator.city ?? "",
      niches: creator.niches,
      content_styles: creator.content_styles,
    },
  });
  const options = [...new Set([...NICHES, ...creator.niches])];

  return (
    <Card variant="surface">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          save.mutate(v, {
            onSuccess: () => {
              toast("Saved", "success");
              reset({ city: v.city ?? "", niches: v.niches, content_styles: v.content_styles });
            },
          }),
        )}
      >
        <h2 className={cardTitle}>Edit your profile</h2>
        <Field label="City" error={errors.city?.message}>
          {(c) => <Input {...c} {...register("city")} autoComplete="address-level2" />}
        </Field>
        <Controller
          control={control}
          name="niches"
          render={({ field }) => (
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">Niches</legend>
              <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3">
                {options.map((n) => (
                  <Checkbox
                    key={n}
                    label={cap(n)}
                    checked={field.value.includes(n)}
                    onChange={(e) =>
                      field.onChange(
                        e.target.checked
                          ? [...field.value, n]
                          : field.value.filter((x) => x !== n),
                      )
                    }
                  />
                ))}
              </div>
              <FieldError>{errors.niches?.message}</FieldError>
            </fieldset>
          )}
        />
        <Controller
          control={control}
          name="content_styles"
          render={({ field }) => (
            <Field
              label="Content styles"
              hint="Separate with commas, e.g. try-on, GRWM, tutorial"
              error={errors.content_styles?.message}
            >
              {(c) => (
                <Input
                  {...c}
                  defaultValue={field.value.join(", ")}
                  onChange={(e) =>
                    field.onChange(
                      e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    )
                  }
                  onBlur={field.onBlur}
                />
              )}
            </Field>
          )}
        />
        <FieldError>{save.error && "Could not save. Try again."}</FieldError>
        <Button type="submit" variant="solid" disabled={!isDirty} loading={save.isPending}>
          Save
        </Button>
      </form>
    </Card>
  );
}

// Share link ---------------------------------------------------------------------------------------

const SHOW: { name: keyof KitInput; label: string }[] = [
  { name: "show_city", label: "City" },
  { name: "show_niches", label: "Niches" },
  { name: "show_styles", label: "Content styles" },
  { name: "show_platforms", label: "Platforms" },
  { name: "show_tier", label: "Tier" },
  { name: "show_followers", label: "Followers" },
  { name: "show_engagement", label: "Engagement" },
  { name: "show_audience", label: "Audience" },
];

const kitDefaults = (k: MediaKit | null): KitInput => ({
  enabled: k?.enabled ?? false,
  display_name: k?.display_name ?? "",
  headline: k?.headline ?? "",
  contact_line: k?.contact_line ?? "",
  show_city: k?.show_city ?? true,
  show_niches: k?.show_niches ?? true,
  show_styles: k?.show_styles ?? true,
  show_platforms: k?.show_platforms ?? true,
  show_tier: k?.show_tier ?? true,
  show_followers: k?.show_followers ?? true,
  show_engagement: k?.show_engagement ?? true,
  show_audience: k?.show_audience ?? true,
});

function ShareCard({ creatorId }: { creatorId: string }) {
  const kit = useMyMediaKit();
  if (kit.isPending) return <Skeleton className="h-64" />;
  if (kit.isError) {
    return (
      <Card variant="surface">
        <EmptyState
          title="Could not load your share link."
          action={
            <Button variant="outline" size="sm" onClick={() => kit.refetch()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  }
  return <ShareForm key={kit.data?.updated_at ?? "new"} creatorId={creatorId} kit={kit.data} />;
}

function ShareForm({ creatorId, kit }: { creatorId: string; kit: MediaKit | null }) {
  const save = useSaveMediaKit(creatorId);
  const rotate = useRotateKitToken();
  const toast = useToast();
  const [confirmRotate, setConfirmRotate] = useState(false);
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty },
  } = useForm<KitInput, unknown, KitValues>({
    resolver: zodResolver(kitSchema),
    defaultValues: kitDefaults(kit),
  });
  const enabled = useWatch({ control, name: "enabled" });
  const link = kit?.enabled && kit.token ? kitUrl(kit.token) : null;

  return (
    <Card variant="surface">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          save.mutate(v, {
            onSuccess: () => toast(v.enabled ? "Share link is on" : "Saved", "success"),
          }),
        )}
      >
        <div>
          <h2 className={cardTitle}>Share my media kit</h2>
          <p className="text-sm text-muted">
            A public page with your niche and stats. It never shows your Mira code, campaigns or
            brands. Phone or email show only if you type them below.
          </p>
        </div>
        <Controller
          control={control}
          name="enabled"
          render={({ field }) => (
            <Switch label="Public link on" checked={field.value} onCheckedChange={field.onChange} />
          )}
        />
        {link && (
          <div className="space-y-2 rounded-md bg-inset p-3">
            <p className="text-[13px] break-all text-muted">{link}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={link} label="Link" />
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-1.5 rounded-sm px-3.5 text-[13px] font-bold text-accent hover:bg-surface sm:h-9"
              >
                <ExternalLink aria-hidden="true" className="size-4" />
                Preview
              </a>
              <Button variant="quiet" size="sm" onClick={() => setConfirmRotate(true)}>
                <RefreshCw aria-hidden="true" className="size-4" />
                New link
              </Button>
            </div>
          </div>
        )}
        {enabled && (
          <>
            <Field label="Name on the page (optional)" error={errors.display_name?.message}>
              {(c) => <Input {...c} {...register("display_name")} />}
            </Field>
            <Field label="One line about you (optional)" error={errors.headline?.message}>
              {(c) => <Input {...c} {...register("headline")} />}
            </Field>
            <Field
              label="Contact (optional)"
              hint="Only if you want brands to reach you directly, e.g. an email."
              error={errors.contact_line?.message}
            >
              {(c) => <Input {...c} {...register("contact_line")} />}
            </Field>
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">Show on the page</legend>
              <div className="grid grid-cols-2 gap-x-3">
                {SHOW.map((s) => (
                  <Checkbox key={s.name} label={s.label} {...register(s.name)} />
                ))}
              </div>
            </fieldset>
          </>
        )}
        <FieldError>{save.error && "Could not save. Check the fields and try again."}</FieldError>
        <Button type="submit" variant="solid" disabled={!isDirty} loading={save.isPending}>
          Save
        </Button>
      </form>
      <Dialog
        title="Make a new link?"
        description="The old link stops working at once. Anyone you shared it with needs the new one."
        open={confirmRotate}
        onOpenChange={setConfirmRotate}
      >
        <div className="mt-4 flex gap-3">
          <Button variant="outline" fullWidth onClick={() => setConfirmRotate(false)}>
            Keep it
          </Button>
          <Button
            variant="solid"
            fullWidth
            loading={rotate.isPending}
            onClick={() =>
              rotate.mutate(undefined, {
                onSuccess: () => {
                  setConfirmRotate(false);
                  toast("New link made. The old one no longer works.", "success");
                },
                onError: () => toast("Could not make a new link. Try again.", "danger"),
              })
            }
          >
            New link
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}

// Private ------------------------------------------------------------------------------------------

function PrivateSection({ creatorId }: { creatorId: string }) {
  const priv = useMyPrivate();
  if (priv.isPending) return <Skeleton className="h-72" />;
  if (priv.isError) {
    return (
      <Card variant="surface">
        <EmptyState
          title="Could not load your private details."
          action={
            <Button variant="outline" size="sm" onClick={() => priv.refetch()}>
              Try again
            </Button>
          }
        />
      </Card>
    );
  }
  if (!priv.data) {
    return (
      <Card variant="surface">
        <EmptyState icon={Lock} title="Mira has not added your private details yet." />
      </Card>
    );
  }
  return <PrivateForm creatorId={creatorId} priv={priv.data} />;
}

const accountOf = (p: MyPrivate, key: string) =>
  (p.payout_account as Record<string, string> | null)?.[key] ?? "";

function PrivateForm({ creatorId, priv }: { creatorId: string; priv: MyPrivate }) {
  const save = useSavePrivate(creatorId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
    getValues,
  } = useForm<PrivateInput, unknown, PrivateValues>({
    resolver: zodResolver(privateSchema),
    defaultValues: {
      phone: priv.phone ?? "",
      email: priv.email ?? "",
      payout_method: (priv.payout_method as PrivateInput["payout_method"]) ?? "",
      payout_title: accountOf(priv, "account_title"),
      payout_number: accountOf(priv, "account_number"),
      payout_bank: accountOf(priv, "bank_name"),
    },
  });

  return (
    <Card variant="surface">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          save.mutate(v, {
            onSuccess: () => {
              toast("Saved", "success");
              reset(getValues());
            },
          }),
        )}
      >
        <div>
          <h2 className={`${cardTitle} flex items-center gap-2`}>
            <Lock aria-hidden="true" className="size-4" />
            Private
          </h2>
          <p className="text-sm text-muted">Only you and Mira see this. Never brands.</p>
        </div>
        <dl className="divide-y divide-border">
          <Detail label="Instagram">{priv.instagram_handle}</Detail>
          <Detail label="TikTok">{priv.tiktok_handle}</Detail>
          <Detail label="YouTube">{priv.youtube_url}</Detail>
        </dl>
        {(priv.instagram_handle || priv.tiktok_handle || priv.youtube_url) && (
          <p className="text-[13px] text-muted">Message Mira to change your handles.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="WhatsApp number" hint="Mira uses this to reach you about campaigns and payments." error={errors.phone?.message}>
            {(c) => <Input {...c} {...register("phone")} type="tel" autoComplete="tel" />}
          </Field>
          <Field label="Email" error={errors.email?.message}>
            {(c) => <Input {...c} {...register("email")} type="email" autoComplete="email" />}
          </Field>
        </div>
        <Field label="Payout method" error={errors.payout_method?.message}>
          {(c) => (
            <Select {...c} {...register("payout_method")}>
              <option value="">Not set</option>
              {PAYOUT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m === "jazzcash" ? "JazzCash" : m === "easypaisa" ? "Easypaisa" : cap(m)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account title" error={errors.payout_title?.message}>
            {(c) => <Input {...c} {...register("payout_title")} autoComplete="name" />}
          </Field>
          <Field label="Account / wallet number" error={errors.payout_number?.message}>
            {(c) => <Input {...c} {...register("payout_number")} inputMode="numeric" />}
          </Field>
        </div>
        <Field label="Bank (if bank transfer)" error={errors.payout_bank?.message}>
          {(c) => <Input {...c} {...register("payout_bank")} />}
        </Field>
        <FieldError>{save.error && "Could not save. Try again."}</FieldError>
        <Button type="submit" variant="solid" disabled={!isDirty} loading={save.isPending}>
          Save private details
        </Button>
      </form>
    </Card>
  );
}
