import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field, FieldError } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/toast-context";
import { SERVICE_OPTIONS } from "@/features/website/forms/shared";
import { useCreateLead } from "../api";
import { newLeadSchema, type NewLeadInput, type NewLeadValues } from "../schemas";

const EMPTY: NewLeadInput = {
  source: "whatsapp",
  name: "",
  company: "",
  phone: "",
  email: "",
  city: "",
  service_key: "",
  message: "",
  next_follow_up: "",
};

/** Admin: add a lead that came by WhatsApp or phone (website leads arrive by themselves). */
export function NewLeadDialog({ onCreated }: { onCreated: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      title="New lead"
      description="Someone who wrote on WhatsApp or called. Website leads arrive by themselves."
      variant="drawer"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="solid" className="sm:ml-auto">
          <Plus aria-hidden="true" className="size-4" />
          New lead
        </Button>
      }
    >
      {open && (
        <NewLeadForm
          onDone={(id) => {
            setOpen(false);
            onCreated(id);
          }}
        />
      )}
    </Dialog>
  );
}

function NewLeadForm({ onDone }: { onDone: (id: string) => void }) {
  const create = useCreateLead();
  const toast = useToast();
  const [failed, setFailed] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewLeadInput, unknown, NewLeadValues>({
    resolver: zodResolver(newLeadSchema),
    defaultValues: EMPTY,
  });

  const onSubmit = handleSubmit((values) => {
    setFailed(false);
    create.mutate(values, {
      onSuccess: (id) => {
        toast("Lead added", "success");
        onDone(id);
      },
      onError: () => setFailed(true),
    });
  });

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <Field label="Source">
        {(c) => (
          <Select {...c} {...register("source")}>
            <option value="whatsapp">WhatsApp</option>
            <option value="manual">Manual (call, meeting, referral)</option>
          </Select>
        )}
      </Field>
      <Field label="Name" error={errors.name?.message}>
        {(c) => <Input {...c} maxLength={120} autoComplete="off" {...register("name")} />}
      </Field>
      <Field label="Company" error={errors.company?.message}>
        {(c) => <Input {...c} maxLength={160} autoComplete="off" {...register("company")} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone / WhatsApp" error={errors.phone?.message}>
          {(c) => <Input {...c} type="tel" maxLength={40} {...register("phone")} />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(c) => <Input {...c} type="email" maxLength={160} {...register("email")} />}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City" error={errors.city?.message}>
          {(c) => <Input {...c} maxLength={80} {...register("city")} />}
        </Field>
        <Field label="Service">
          {(c) => (
            <Select {...c} {...register("service_key")}>
              <option value="">Not sure yet</option>
              {SERVICE_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="What they asked for" error={errors.message?.message}>
        {(c) => <Textarea {...c} rows={4} maxLength={4000} {...register("message")} />}
      </Field>
      <Field label="Next follow-up" error={errors.next_follow_up?.message}>
        {(c) => <Input {...c} type="date" {...register("next_follow_up")} />}
      </Field>
      {failed && <FieldError>Could not add the lead. Try again.</FieldError>}
      <Button type="submit" variant="solid" fullWidth loading={create.isPending}>
        Add lead
      </Button>
    </form>
  );
}
