import { zodResolver } from "@hookform/resolvers/zod";
import { Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import { useChangeOwnPassword, useMe, WrongCurrentPassword } from "@/features/auth/api";
import { authErrorMessage } from "@/features/auth/errors";
import { profilePasswordSchema, type ProfilePasswordValues } from "@/features/auth/schemas";
import { cn } from "@/lib/cn";
import { useUiStore, type Theme } from "@/stores/ui";
import { useSaveTheme, useUpdateProfile } from "../api";
import { profileSchema, type ProfileInput, type ProfileValues } from "../schemas";

const cardTitle = "font-sans text-base font-bold tracking-body";

/** Profile for every role: name, phone, password, theme. */
export function ProfilePage({ title = "Profile", children }: { title?: string; children?: ReactNode }) {
  const me = useMe();
  return (
    <>
      <h1 className="mb-4 text-h2 sm:sr-only">{title}</h1>
      {me.isPending ? (
        <div role="status" aria-label="Loading profile" className="max-w-xl space-y-4">
          <Skeleton className="h-56" />
          <Skeleton className="h-48" />
        </div>
      ) : me.isError || !me.data ? (
        <Card variant="surface">
          <EmptyState
            title="Could not load your profile."
            action={
              <Button variant="outline" size="sm" onClick={() => me.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="max-w-xl space-y-4">
          <DetailsCard
            key={me.data.updated_at}
            fullName={me.data.full_name ?? ""}
            phone={me.data.phone ?? ""}
          />
          {children}
          <PasswordCard />
          <ThemeCard />
        </div>
      )}
    </>
  );
}

function DetailsCard({ fullName, phone }: { fullName: string; phone: string }) {
  const update = useUpdateProfile();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ProfileInput, unknown, ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: fullName, phone },
  });
  return (
    <Card variant="surface">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          update.mutate(v, { onSuccess: () => toast("Profile saved", "success") }),
        )}
      >
        <h2 className={cardTitle}>Your details</h2>
        <Field label="Name" error={errors.full_name?.message}>
          {(c) => <Input {...c} {...register("full_name")} autoComplete="name" />}
        </Field>
        <Field label="Phone" hint="For your Mira login account." error={errors.phone?.message}>
          {(c) => <Input {...c} {...register("phone")} type="tel" autoComplete="tel" />}
        </Field>
        <FieldError>{update.error && "Could not save. Try again."}</FieldError>
        <Button type="submit" variant="solid" disabled={!isDirty} loading={update.isPending}>
          Save
        </Button>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const update = useChangeOwnPassword();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfilePasswordValues>({ resolver: zodResolver(profilePasswordSchema) });
  return (
    <Card variant="surface">
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) =>
          update.mutate({ current: v.current, password: v.password }, {
            onSuccess: () => {
              reset({ current: "", password: "", confirm: "" });
              toast("Password changed", "success");
            },
          }),
        )}
      >
        <h2 className={cardTitle}>Change password</h2>
        <Field label="Current password" error={errors.current?.message}>
          {(c) => (
            <Input {...c} {...register("current")} type="password" autoComplete="current-password" />
          )}
        </Field>
        <Field label="New password" hint="At least 8 characters" error={errors.password?.message}>
          {(c) => (
            <Input {...c} {...register("password")} type="password" autoComplete="new-password" />
          )}
        </Field>
        <Field label="Repeat new password" error={errors.confirm?.message}>
          {(c) => (
            <Input {...c} {...register("confirm")} type="password" autoComplete="new-password" />
          )}
        </Field>
        <FieldError>
          {update.error &&
            (update.error instanceof WrongCurrentPassword
              ? "Your current password is wrong."
              : authErrorMessage(update.error, "password"))}
        </FieldError>
        <Button type="submit" variant="solid" loading={update.isPending}>
          Change password
        </Button>
      </form>
    </Card>
  );
}

function ThemeCard() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const save = useSaveTheme();
  const pick = (t: Theme) => {
    setTheme(t);
    save.mutate(t);
  };
  return (
    <Card variant="surface" className="space-y-3">
      <h2 className={cardTitle}>Theme</h2>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-2">
        {(
          [
            ["dark", "Dark", Moon],
            ["light", "Light", Sun],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={theme === value}
            onClick={() => pick(value)}
            className={cn(
              "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-semibold",
              theme === value
                ? "border-transparent bg-chip text-chip-fg"
                : "border-border text-muted hover:text-text",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </button>
        ))}
      </div>
    </Card>
  );
}
