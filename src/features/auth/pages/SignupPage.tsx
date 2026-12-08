import { zodResolver } from "@hookform/resolvers/zod";
import { Megaphone, Video } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useSignUp } from "../api";
import { AuthCard, authLinkClasses } from "../components/AuthCard";
import { authErrorMessage } from "../errors";
import { signupSchema, type SignupValues } from "../schemas";

const roles = [
  { value: "brand", label: "I'm a brand", Icon: Megaphone },
  { value: "creator", label: "I'm a creator", Icon: Video },
] as const;

export function Component() {
  const signUp = useSignUp();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupValues>({ resolver: zodResolver(signupSchema) });

  // Only reached if email confirmation gets switched on: no session, so no redirect.
  if (signUp.data && !signUp.data.signedIn) {
    return (
      <AuthCard
        title="Check your email"
        intro="If this address can be used, we've sent a link to confirm it."
        footer={
          <Link to="/login" className={authLinkClasses}>
            Back to log in
          </Link>
        }
      />
    );
  }

  return (
    <AuthCard
      title="Create account"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className={authLinkClasses}>
            Log in
          </Link>
        </>
      }
    >
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => signUp.mutate(v))}>
        <fieldset className="space-y-1.5">
          <legend className="sr-only">Account type</legend>
          <div className="grid grid-cols-2 gap-3">
            {roles.map(({ value, label, Icon }) => (
              <label
                key={value}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-[1.5px] border-line px-2 py-4 text-center text-[15px] font-semibold text-aubergine transition has-checked:border-aubergine has-checked:bg-blush/50 has-focus-visible:ring-2 has-focus-visible:ring-plum"
              >
                <input {...register("role")} type="radio" value={value} className="sr-only" />
                <Icon aria-hidden="true" className="size-6" />
                {label}
              </label>
            ))}
          </div>
          <FieldError>{errors.role?.message}</FieldError>
        </fieldset>
        <Field label="Your name" error={errors.fullName?.message}>
          {(control) => <Input {...control} {...register("fullName")} autoComplete="name" />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <Input {...control} {...register("email")} type="email" autoComplete="email" />
          )}
        </Field>
        <Field label="Password" hint="At least 8 characters" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("password")}
              type="password"
              autoComplete="new-password"
            />
          )}
        </Field>
        <FieldError>{signUp.error && authErrorMessage(signUp.error, "signup")}</FieldError>
        <Button type="submit" fullWidth loading={signUp.isPending}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
