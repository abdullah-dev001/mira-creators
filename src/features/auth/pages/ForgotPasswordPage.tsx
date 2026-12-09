import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { EMAIL_AUTH_ENABLED } from "@/lib/config";
import { RESET_PASSWORD_WHATSAPP_URL } from "@/lib/constants";
import { useRequestPasswordReset } from "../api";
import { AuthCard, authLinkClasses } from "../components/AuthCard";
import { authErrorMessage } from "../errors";
import { forgotPasswordSchema, type ForgotPasswordValues } from "../schemas";

const backToLogin = (
  <Link to="/login" className={authLinkClasses}>
    Back to log in
  </Link>
);

export function Component() {
  return EMAIL_AUTH_ENABLED ? <EmailReset /> : <WhatsAppReset />;
}

/** Until custom SMTP is set up (VITE_EMAIL_AUTH_ENABLED off). */
function WhatsAppReset() {
  return (
    <AuthCard
      title="Forgot password"
      intro="Message us on WhatsApp to reset your password."
      footer={backToLogin}
    >
      <ButtonLink href={RESET_PASSWORD_WHATSAPP_URL} className="w-full">
        Message us on WhatsApp
      </ButtonLink>
    </AuthCard>
  );
}

function EmailReset() {
  const reset = useRequestPasswordReset();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });

  // Same words whether or not the address has an account.
  if (reset.isSuccess) {
    return (
      <AuthCard
        title="Check your email"
        intro={`If an account uses ${getValues("email")}, we've sent it a link to choose a new password. The link works once and expires in 1 hour.`}
        footer={backToLogin}
      >
        <p className="text-sm text-ink-muted">
          Nothing after a few minutes? Check spam, or{" "}
          <a href={RESET_PASSWORD_WHATSAPP_URL} className={authLinkClasses}>
            message us on WhatsApp
          </a>
          .
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot password"
      intro="Enter your email and we'll send you a link to choose a new password."
      footer={backToLogin}
    >
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => reset.mutate(v))}>
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <Input {...control} {...register("email")} type="email" autoComplete="email" />
          )}
        </Field>
        <FieldError>{reset.error && authErrorMessage(reset.error, "reset")}</FieldError>
        <Button type="submit" fullWidth loading={reset.isPending}>
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}
