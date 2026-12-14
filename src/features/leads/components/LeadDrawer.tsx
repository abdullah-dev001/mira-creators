import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import { LEAD_STATUSES, useUpdateLead, type Lead } from "../api";
import { leadEditSchema, type LeadEditInput, type LeadEditValues } from "../schemas";
import { serviceLabel, SOURCE_LABEL, whatsappHref } from "../format";
import { ConvertToBrand } from "./ConvertActions";
import { Detail, ExternalLink, PlainText } from "./parts";

type Props = { lead: Lead | null; onClose: () => void };

export function LeadDrawer({ lead, onClose }: Props) {
  return (
    <Dialog
      variant="drawer"
      title={lead ? lead.company || lead.name : "Lead"}
      open={Boolean(lead)}
      onOpenChange={(open) => !open && onClose()}
    >
      {lead && <LeadDetail key={lead.id} lead={lead} onSaved={onClose} />}
    </Dialog>
  );
}

function LeadDetail({ lead, onSaved }: { lead: Lead; onSaved: () => void }) {
  const toast = useToast();
  const update = useUpdateLead();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<LeadEditInput, unknown, LeadEditValues>({
    resolver: zodResolver(leadEditSchema),
    defaultValues: {
      status: lead.status,
      next_follow_up: lead.next_follow_up ?? "",
      notes: lead.notes ?? "",
    },
  });

  const onSubmit = handleSubmit((patch) => {
    update.mutate(
      { id: lead.id, patch },
      {
        // Close only once saved: on an error the drawer stays open with the edits.
        onSuccess: () => {
          toast("Lead saved", "success");
          onSaved();
        },
        onError: () => toast("Could not save the lead. Try again.", "danger"),
      },
    );
  });

  const wa = whatsappHref(lead.phone);
  const utm = lead.utm && typeof lead.utm === "object" ? Object.entries(lead.utm) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <StatusBadge status={lead.status} />
        <span>
          {SOURCE_LABEL[lead.source] ?? lead.source} · <DateText value={lead.created_at} relative />
        </span>
      </div>

      <dl className="divide-y divide-border">
        <Detail label="Name">{lead.name}</Detail>
        <Detail label="Brand">{lead.company}</Detail>
        <Detail label="WhatsApp">
          {wa ? <ExternalLink href={wa}>{lead.phone}</ExternalLink> : lead.phone}
        </Detail>
        <Detail label="Email">
          {lead.email && (
            <a href={`mailto:${lead.email}`} className="text-accent underline underline-offset-2">
              {lead.email}
            </a>
          )}
        </Detail>
        <Detail label="City">{lead.city}</Detail>
        <Detail label="Service">{serviceLabel(lead.service_key)}</Detail>
        <Detail label="Budget">{lead.budget_range}</Detail>
        <Detail label="Launch">{lead.launch_date}</Detail>
        <Detail label="Page">{lead.page}</Detail>
        <Detail label="UTM">{utm.map(([k, v]) => `${k}=${String(v)}`).join(", ")}</Detail>
      </dl>

      {lead.message && (
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold">Message</p>
          <PlainText>{lead.message}</PlainText>
        </div>
      )}

      <ConvertToBrand lead={lead} />

      <form noValidate onSubmit={onSubmit} className="space-y-4 border-t border-border pt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status" error={errors.status?.message}>
            {(c) => (
              <Select {...c} {...register("status")}>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Next follow-up" error={errors.next_follow_up?.message}>
            {(c) => <Input {...c} {...register("next_follow_up")} type="date" />}
          </Field>
        </div>
        <Field label="Notes" error={errors.notes?.message}>
          {(c) => <Textarea {...c} {...register("notes")} rows={5} maxLength={4000} />}
        </Field>
        <Button
          type="submit"
          variant="solid"
          fullWidth
          disabled={!isDirty}
          loading={update.isPending}
        >
          Save
        </Button>
      </form>
    </div>
  );
}
