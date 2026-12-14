import { Check, MessageSquareWarning } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DateText } from "@/components/ui/DateText";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/toast-context";
import { PlainText } from "@/features/leads/components/parts";
import { useReviewDeliverable, type BrandDeliverable, type DeliverableStatus } from "../api";
import { kindLabel, platformLabel } from "../format";
import { reviewFeedbackSchema } from "../schemas";
import { FilePreview } from "./FilePreview";

const BRAND_LABELS: Partial<Record<DeliverableStatus, string>> = {
  sent_to_brand: "Waiting for you",
  approved_brand: "Approved",
  published: "Live",
};

/** One deliverable sent to the brand: preview + Approve / Request changes while it waits. */
export function BrandReviewCard({ deliverable: d }: { deliverable: BrandDeliverable }) {
  const review = useReviewDeliverable();
  const toast = useToast();
  const waiting = d.status === "sent_to_brand";
  const latest = d.files[0];

  return (
    <Card variant="surface" className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold break-words">{d.title}</p>
          <p className="text-xs text-muted">
            {[kindLabel(d.kind), platformLabel(d.platform)].filter(Boolean).join(" · ")}
            {d.scheduled_for && (
              <>
                {" · "}
                <DateText value={d.scheduled_for} />
              </>
            )}
          </p>
        </div>
        <StatusBadge
          status={d.status as DeliverableStatus}
          label={BRAND_LABELS[d.status as DeliverableStatus]}
        />
      </div>
      {latest && <FilePreview file={latest} brand />}
      {d.caption && <PlainText>{d.caption}</PlainText>}
      {d.brand_feedback && !waiting && (
        <div className="space-y-1">
          <p className="text-[13px] font-semibold">Your feedback</p>
          <PlainText>{d.brand_feedback}</PlainText>
        </div>
      )}
      {waiting && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="solid"
            fullWidth
            disabled={review.isPending}
            onClick={() =>
              // mutateAsync: the card unmounts optimistically, so mutate() callbacks would not run.
              review.mutateAsync({ id: d.id, decision: "approved_brand" }).then(
                () => toast("Approved", "success"),
                () => toast("Could not approve. Try again.", "danger"),
              )
            }
          >
            <Check aria-hidden="true" className="size-4" />
            Approve
          </Button>
          <RequestChanges
            pending={review.isPending}
            onSend={(feedback, done) =>
              review.mutateAsync({ id: d.id, decision: "changes_requested", feedback }).then(
                () => {
                  toast("Sent to the Mira team", "success");
                  done();
                },
                () => toast("Could not send. Try again.", "danger"),
              )
            }
          />
        </div>
      )}
    </Card>
  );
}

function RequestChanges({
  pending,
  onSend,
}: {
  pending: boolean;
  onSend: (feedback: string, done: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();
  return (
    <Dialog
      title="Request changes"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline" fullWidth>
          <MessageSquareWarning aria-hidden="true" className="size-4" />
          Request changes
        </Button>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = reviewFeedbackSchema.safeParse(value);
          if (!parsed.success) {
            setError(parsed.error.issues[0].message);
            return;
          }
          setError(undefined);
          onSend(parsed.data, () => {
            setOpen(false);
            setValue("");
          });
        }}
      >
        <Field label="What should change?" error={error}>
          {(c) => (
            <Textarea
              {...c}
              rows={5}
              maxLength={2000}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" variant="solid" fullWidth loading={pending}>
          Send to Mira
        </Button>
      </form>
    </Dialog>
  );
}
