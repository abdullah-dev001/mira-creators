import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/Button";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useSignIn } from "../api";
import { AuthCard, authLinkClasses } from "../components/AuthCard";
import { authErrorMessage } from "../errors";
import { loginSchema, type LoginValues } from "../schemas";

export function Component() {
  const [params] = useSearchParams();
  const signIn = useSignIn();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const next = params.get("next");

  // On success the RedirectIfAuthed guard moves the user on.
  return (
    <AuthCard
      title="Log in"
      footer={
        <>
          New to Mira?{" "}
          <Link
            to={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"}
            className={authLinkClasses}
          >
            Create an account
          </Link>
        </>
      }
    >
      <form className="space-y-4" noValidate onSubmit={handleSubmit((v) => signIn.mutate(v))}>
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <Input {...control} {...register("email")} type="email" autoComplete="email" />
          )}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("password")}
              type="password"
              autoComplete="current-password"
            />
          )}
        </Field>
        <FieldError>{signIn.error && authErrorMessage(signIn.error, "login")}</FieldError>
        <Button type="submit" fullWidth loading={signIn.isPending}>
          Log in
        </Button>
        <p className="text-center text-[15px]">
          <Link to="/forgot-password" className={authLinkClasses}>
            Forgot password?
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
