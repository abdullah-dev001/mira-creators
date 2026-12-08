import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, FieldError } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CREATE_USER_ERROR } from "../../../../supabase/functions/_shared/create-user";
import { useCreateLogin } from "../api";

type Target =
  | { role: "brand"; brandId: string; brandName: string }
  | { role: "creator"; creatorId: string; code: string };

const formSchema = z.object({
  full_name: z.string().trim().min(1, "Enter their name").max(120, "Keep it under 120 characters"),
  email: z.email("Enter a valid email").trim().toLowerCase().max(254),
  member_role: z.enum(["owner", "member"]),
});
type FormInput = z.input<typeof formSchema>;
type FormValues = z.output<typeof formSchema>;

type Props = {
  target: Target;
  trigger: ReactNode;
  defaults?: { full_name?: string; email?: string };
};

/** Creates the login through admin-create-user and shows the temp password once. */
export function CreateLoginDialog({ target, trigger, defaults }: Props) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState<string | null>(null);
  const [email, setEmail] = useState("");

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setPassword(null); // forget it as soon as the dialog closes
  }

  const title =
    target.role === "brand"
      ? `Add member to ${target.brandName}`
      : `Create login for ${target.code}`;

  return (
    <Dialog
      title={password ? "Login created" : title}
      trigger={trigger}
      open={open}
      onOpenChange={onOpenChange}
    >
      {password ? (
        <TempPassword email={email} password={password} onDone={() => onOpenChange(false)} />
      ) : (
        <LoginForm
          target={target}
          defaults={defaults}
          onCreated={(e, pw) => {
            setEmail(e);
            setPassword(pw);
          }}
        />
      )}
    </Dialog>
  );
}

function LoginForm({
  target,
  defaults,
  onCreated,
}: {
  target: Target;
  defaults?: Props["defaults"];
  onCreated: (email: string, password: string) => void;
}) {
  const create = useCreateLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      full_name: defaults?.full_name ?? "",
      email: defaults?.email ?? "",
      member_role: "member",
    },
  });

  const onSubmit = handleSubmit((v) => {
    const input =
      target.role === "brand"
        ? {
            role: "brand" as const,
            email: v.email,
            full_name: v.full_name,
            brand_id: target.brandId,
            member_role: v.member_role,
          }
        : {
            role: "creator" as const,
            email: v.email,
            full_name: v.full_name,
            creator_id: target.creatorId,
          };
    create.mutate(input, { onSuccess: (pw) => onCreated(v.email, pw) });
  });

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <Field label="Full name" error={errors.full_name?.message}>
        {(c) => <Input {...c} {...register("full_name")} autoComplete="off" />}
      </Field>
      <Field label="Login email" error={errors.email?.message}>
        {(c) => (
          <Input {...c} {...register("email")} type="email" inputMode="email" autoComplete="off" />
        )}
      </Field>
      {target.role === "brand" && (
        <Field label="Role in the brand">
          {(c) => (
            <Select {...c} {...register("member_role")}>
              <option value="member">Member</option>
              <option value="owner">Owner</option>
            </Select>
          )}
        </Field>
      )}
      <p className="text-[13px] text-muted">
        A temporary password is created for them. They must change it when they first log in.
      </p>
      {create.isError && <FieldError>{CREATE_USER_ERROR}</FieldError>}
      <Button type="submit" variant="solid" fullWidth loading={create.isPending}>
        Create login
      </Button>
    </form>
  );
}

function TempPassword({
  email,
  password,
  onDone,
}: {
  email: string;
  password: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `Login: https://miracreators.online/login\nEmail: ${email}\nTemporary password: ${password}`,
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Send these on WhatsApp now. The password is shown only once and is not saved anywhere.
      </p>
      <dl className="space-y-3 rounded-md bg-inset p-4 text-sm">
        <div>
          <dt className="text-xs font-bold text-muted">Email</dt>
          <dd className="break-all">{email}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold text-muted">Temporary password</dt>
          <dd className="font-mono text-base break-all select-all">{password}</dd>
        </div>
      </dl>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" onClick={copy}>
          {copied ? (
            <Check aria-hidden="true" className="size-4" />
          ) : (
            <Copy aria-hidden="true" className="size-4" />
          )}
          {copied ? "Copied" : "Copy login details"}
        </Button>
        <Button variant="solid" onClick={onDone}>
          Done
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? "Login details copied" : ""}
      </p>
    </div>
  );
}
