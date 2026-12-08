import { zodResolver } from "@hookform/resolvers/zod";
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

/** Creates the login through admin-create-user; TempPasswordDialog then shows the password. */
export function CreateLoginDialog({ target, trigger, defaults }: Props) {
  const [open, setOpen] = useState(false);
  const title =
    target.role === "brand"
      ? `Add member to ${target.brandName}`
      : `Create login for ${target.code}`;

  return (
    <Dialog title={title} trigger={trigger} open={open} onOpenChange={setOpen}>
      <LoginForm target={target} defaults={defaults} onCreated={() => setOpen(false)} />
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
  onCreated: () => void;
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
    create.mutate(input, { onSuccess: onCreated });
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
