import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { Button } from "@/components/ui/Button";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useMe, useUpdatePassword } from "../api";
import { AuthCard } from "../components/AuthCard";
import { LogoutButton } from "../components/LogoutButton";
import { AccountErrorScreen, LoadingScreen, SuspendedScreen } from "../components/screens";
import { authErrorMessage } from "../errors";
import { accountPath } from "../redirect";
import { changePasswordSchema, type ChangePasswordValues } from "../schemas";

export function Component() {
  const me = useMe();
  const update = useUpdatePassword();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema) });

  if (me.isPending) return <LoadingScreen />;
  if (!me.data) return <AccountErrorScreen onRetry={() => me.refetch()} />;

  const path = accountPath(me.data);
  if (path === "suspended") return <SuspendedScreen />;
  // Also how the user moves on once the new password has cleared the flag.
  if (path !== "/change-password") return <Navigate to={path} replace />;

  return (
    <AuthCard title="Choose a new password" intro="Replace your temporary password to continue.">
      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit((v) => update.mutate(v.password))}
      >
        <Field label="New password" hint="At least 8 characters" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("password")}
              type="password"
              autoComplete="new-password"
            />
          )}
        </Field>
        <Field label="Repeat new password" error={errors.confirm?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("confirm")}
              type="password"
              autoComplete="new-password"
            />
          )}
        </Field>
        <FieldError>{update.error && authErrorMessage(update.error, "password")}</FieldError>
        <Button type="submit" fullWidth loading={update.isPending}>
          Save password
        </Button>
        <LogoutButton variant="ghost" />
      </form>
    </AuthCard>
  );
}
