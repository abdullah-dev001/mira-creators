import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import {
  APPLICATION_STATUSES,
  useUpdateApplication,
  type ApplicationStatus,
  type CreatorApplication,
} from "../api";
import { instagramHref, tiktokHref, whatsappHref } from "../format";
import {
  applicationEditSchema,
  type ApplicationEditInput,
  type ApplicationEditValues,
} from "../schemas";
import { AcceptApplication } from "./ConvertActions";
import { Detail, ExternalLink, PlainText } from "./parts";

type Props = { application: CreatorApplication | null; onClose: () => void };

export function ApplicationDrawer({ application, onClose }: Props) {
  return (
    <Dialog
      variant="drawer"
      title={application?.full_name ?? "Application"}
      open={Boolean(application)}
      onOpenChange={(open) => !open && onClose()}
    >
      {application && (
        <ApplicationDetail key={application.id} application={application} onSaved={onClose} />
      )}
    </Dialog>
  );
}

function ApplicationDetail({
  application: a,
  onSaved,
}: {
  application: CreatorApplication;
  onSaved: () => void;
}) {
  const toast = useToast();
  const update = useUpdateApplication();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ApplicationEditInput, unknown, ApplicationEditValues>({
    resolver: zodResolver(applicationEditSchema),
    defaultValues: { status: a.status as ApplicationStatus, notes: a.notes ?? "" },
  });

  const onSubmit = handleSubmit((patch) => {
    update.mutate(
      { id: a.id, patch },
      {
        // Close only once saved: on an error the drawer stays open with the edits.
        onSuccess: () => {
          toast("Application saved", "success");
          onSaved();
        },
        onError: () => toast("Could not save the application. Try again.", "danger"),
      },
    );
  });

  const wa = whatsappHref(a.phone);
  const ig = instagramHref(a.instagram_handle);
  const tt = tiktokHref(a.tiktok_handle);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <StatusBadge status={a.status as ApplicationStatus} />
        <span>
          Applied <DateText value={a.created_at} relative />
        </span>
      </div>

      <dl className="divide-y divide-border">
        <Detail label="City">{a.city}</Detail>
        <Detail label="Instagram">
          {a.instagram_handle &&
            (ig ? (
              <ExternalLink href={ig}>@{a.instagram_handle}</ExternalLink>
            ) : (
              a.instagram_handle
            ))}
        </Detail>
        <Detail label="TikTok">
          {a.tiktok_handle &&
            (tt ? <ExternalLink href={tt}>@{a.tiktok_handle}</ExternalLink> : a.tiktok_handle)}
        </Detail>
        <Detail label="Followers">{a.followers}</Detail>
        <Detail label="Niches">
          {a.niches.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {a.niches.map((n) => (
                <Badge key={n}>{n}</Badge>
              ))}
            </span>
          )}
        </Detail>
        <Detail label="WhatsApp">
          {wa ? <ExternalLink href={wa}>{a.phone}</ExternalLink> : a.phone}
        </Detail>
        <Detail label="Email">
          {a.email && (
            <a href={`mailto:${a.email}`} className="text-accent underline underline-offset-2">
              {a.email}
            </a>
          )}
        </Detail>
      </dl>

      {a.message && (
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold">Message</p>
          <PlainText>{a.message}</PlainText>
        </div>
      )}

      <AcceptApplication application={a} />

      <form noValidate onSubmit={onSubmit} className="space-y-4 border-t border-border pt-5">
        <Field label="Status" error={errors.status?.message}>
          {(c) => (
            <Select {...c} {...register("status")}>
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Notes" error={errors.notes?.message}>
          {(c) => <Textarea {...c} {...register("notes")} rows={4} maxLength={4000} />}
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
