import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { EMAIL_AUTH_ENABLED } from "@/lib/config";
import { authLink, supabase } from "@/lib/supabase";
import { useSession, useUpdatePassword } from "../api";
import { AuthCard, authLinkClasses } from "../components/AuthCard";
import { LoadingScreen } from "../components/screens";
import { authErrorMessage } from "../errors";
import { changePasswordSchema, type ChangePasswordValues } from "../schemas";

/**
 * Opened from the reset email. The link signs the user in for this one purpose (Supabase fires
 * PASSWORD_RECOVERY); the form is shown only then, never to someone who is simply logged in.
 */
export function Component() {
  const session = useSession();
  const [recovery, setRecovery] = useState(authLink.recovery);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!EMAIL_AUTH_ENABLED) return <Navigate to="/forgot-password" replace />;
  if (session === undefined && !authLink.error) return <LoadingScreen />;
  if (!session || !recovery || authLink.error) return <ExpiredLink />;
  return <NewPasswordForm />;
}

function ExpiredLink() {
  return (
    <AuthCard
      title="This link has expired"
      intro="Reset links work once and only for 1 hour. Ask for a new one."
      footer={
        <Link to="/login" className={authLinkClasses}>
          Back to log in
        </Link>
      }
    >
      <ButtonLink href="/forgot-password" className="w-full">
        Send a new link
      </ButtonLink>
    </AuthCard>
  );
}

function NewPasswordForm() {
  const update = useUpdatePassword();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema) });

  return (
    <AuthCard title="Choose a new password">
      <form
        className="space-y-4"
        noValidate
        onSubmit={handleSubmit((v) =>
          update.mutate(v.password, { onSuccess: () => navigate("/app", { replace: true }) }),
        )}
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
      </form>
    </AuthCard>
  );
}
