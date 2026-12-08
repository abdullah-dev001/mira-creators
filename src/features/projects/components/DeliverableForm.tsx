import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { DELIVERABLE_KINDS, type Deliverable } from "../api";
import { PLATFORMS } from "../briefs";
import { kindLabel, platformLabel, toLocalInput } from "../format";
import { deliverableSchema, type DeliverableInput, type DeliverableValues } from "../schemas";

type Props = {
  deliverable?: Deliverable;
  submitLabel: string;
  pending: boolean;
  onSubmit: (values: DeliverableValues) => void;
};

export function DeliverableForm({ deliverable: d, submitLabel, pending, onSubmit }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DeliverableInput, unknown, DeliverableValues>({
    resolver: zodResolver(deliverableSchema),
    defaultValues: {
      title: d?.title ?? "",
      kind: (d?.kind as DeliverableInput["kind"]) ?? "reel",
      platform: d?.platform ?? "",
      scheduled_for: toLocalInput(d?.scheduled_for ?? null),
      due_date: d?.due_date ?? "",
      caption: d?.caption ?? "",
    },
  });
  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Field label="Title" error={errors.title?.message}>
        {(c) => <Input {...c} maxLength={160} {...register("title")} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kind" error={errors.kind?.message}>
          {(c) => (
            <Select {...c} {...register("kind")}>
              {DELIVERABLE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {kindLabel(k)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Platform" error={errors.platform?.message}>
          {(c) => (
            <Select {...c} {...register("platform")}>
              <option value="">None</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {platformLabel(p)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Scheduled for" error={errors.scheduled_for?.message}>
          {(c) => <Input {...c} type="datetime-local" {...register("scheduled_for")} />}
        </Field>
        <Field label="Due date" error={errors.due_date?.message}>
          {(c) => <Input {...c} type="date" {...register("due_date")} />}
        </Field>
      </div>
      <Field label="Caption" error={errors.caption?.message}>
        {(c) => <Textarea {...c} rows={3} maxLength={4000} {...register("caption")} />}
      </Field>
      <Button type="submit" variant="solid" fullWidth loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
