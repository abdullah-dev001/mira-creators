import { Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs } from "@/components/ui/Tabs";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import { PlainText } from "@/features/leads/components/parts";
import {
  BRAND_FILE_KINDS,
  useDeleteFile,
  useUpdateDeliverable,
  type DeliverablePatch,
  type DeliverableStatus,
  type DeliverableWithFiles,
  type FileKind,
  type ProjectRow,
} from "../api";
import { adminNextStatuses, kindLabel, platformLabel } from "../format";
import { AddFileForm } from "./AddFileForm";
import { DeliverableForm } from "./DeliverableForm";
import { FilePreview } from "./FilePreview";
import { useIdentityGuard } from "./IdentityGuard";

type Props = {
  project: ProjectRow;
  deliverable: DeliverableWithFiles | null;
  onClose: () => void;
};

export function DeliverableDrawer({ project, deliverable, onClose }: Props) {
  return (
    <Dialog
      variant="drawer"
      title={deliverable?.title ?? "Deliverable"}
      open={Boolean(deliverable)}
      onOpenChange={(open) => !open && onClose()}
    >
      {deliverable && <Detail key={deliverable.id} project={project} d={deliverable} />}
    </Dialog>
  );
}

function Detail({ project, d }: { project: ProjectRow; d: DeliverableWithFiles }) {
  const [tab, setTab] = useState("files");
  const update = useUpdateDeliverable(project.id);
  const toast = useToast();
  const identity = useIdentityGuard(project.id);
  const [driveOk, setDriveOk] = useState(false);
  const save = (patch: DeliverablePatch, done: string, after?: () => void) =>
    update.mutate(
      { id: d.id, patch },
      {
        onSuccess: () => {
          toast(done, "success");
          after?.();
        },
        // Database rules (e.g. "add the post link before marking it published") are shown as is.
        onError: (e) =>
          toast(
            (e as { code?: string }).code === "P0001" ? e.message : "Could not save. Try again.",
            "danger",
          ),
      },
    );
  const brandFiles = d.deliverable_files.filter((f) => BRAND_FILE_KINDS.includes(f.kind as FileKind));
  const brandReady = brandFiles.length > 0;
  const hasDriveLink = brandFiles.some((f) => Boolean(f.external_url));
  const sent = ["sent_to_brand", "approved_brand", "published"].includes(d.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <StatusBadge status={d.status as DeliverableStatus} />
        <span>
          {[kindLabel(d.kind), platformLabel(d.platform), d.current_version ? `v${d.current_version}` : null]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>

      {d.brand_feedback && (
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold">Brand feedback</p>
          <PlainText>{d.brand_feedback}</PlainText>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label="Status">
            {(c) => (
              <Select
                {...c}
                value={d.status}
                disabled={update.isPending}
                onChange={(e) => save({ status: e.target.value }, "Status updated")}
              >
                {adminNextStatuses(d.status, Boolean(d.published_url)).map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {!sent && (
          <Button
            variant="solid"
            disabled={!brandReady || (hasDriveLink && !driveOk)}
            loading={update.isPending}
            onClick={() => save({ status: "sent_to_brand" }, "Sent to brand")}
          >
            <Send aria-hidden="true" className="size-4" />
            Send to brand
          </Button>
        )}
      </div>
      {!sent && hasDriveLink && (
        <Checkbox
          className="-mt-2"
          label="This video link is from Mira's own Drive (D-14)"
          checked={driveOk}
          onChange={(e) => setDriveOk(e.target.checked)}
        />
      )}
      {!sent && !brandReady && (
        <p className="-mt-3 text-[13px] text-muted">
          Add a watermarked preview or final file (videos: a link from Mira's own Drive) before
          sending.
        </p>
      )}

      <Tabs
        label="Deliverable sections"
        value={tab}
        onValueChange={setTab}
        tabs={[
          { value: "files", label: "Files", content: <FilesSection project={project} d={d} /> },
          {
            value: "details",
            label: "Details",
            content: (
              <DeliverableForm
                key={d.updated_at}
                deliverable={d}
                submitLabel="Save"
                pending={update.isPending}
                onSubmit={(v) => identity.guard([v.title, v.caption], () => save(v, "Saved"))}
              />
            ),
          },
          {
            value: "internal",
            label: "Feedback",
            content: (
              <div className="space-y-6">
                {d.campaign_creator_id && (
                  <FeedbackField
                    d={d}
                    field="creator_feedback"
                    label="Feedback for the creator"
                    hint="The creator sees this on their task. Brands never see it."
                    max={2000}
                    pending={update.isPending}
                    onSave={save}
                  />
                )}
                <FeedbackField
                  d={d}
                  field="internal_feedback"
                  label="Internal feedback"
                  hint="Mira only. Brands and creators never see this."
                  max={4000}
                  pending={update.isPending}
                  onSave={save}
                />
              </div>
            ),
          },
        ]}
      />
      {identity.dialog}
    </div>
  );
}

function FilesSection({ project, d }: { project: ProjectRow; d: DeliverableWithFiles }) {
  const remove = useDeleteFile(project.id);
  const toast = useToast();
  return (
    <div className="space-y-5">
      <AddFileForm projectId={project.id} deliverable={d} />
      {d.deliverable_files.length === 0 ? (
        <EmptyState title="No files yet." />
      ) : (
        <ul className="space-y-4">
          {d.deliverable_files.map((f) => (
            <li key={f.id} className="flex gap-2 rounded-md border border-border p-3">
              <div className="min-w-0 flex-1">
                <FilePreview file={f} />
                {f.note && <p className="mt-2 text-xs text-muted">{f.note}</p>}
              </div>
              <ConfirmButton
                trigger={
                  <IconButton aria-label={`Delete v${f.version} ${kindLabel(f.kind)}`}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </IconButton>
                }
                title={`Delete v${f.version}?`}
                description="The file is removed for good. If the brand could see it, they no longer can."
                confirmLabel="Delete file"
                errorText="Could not remove the file."
                onConfirm={() =>
                  remove.mutateAsync(f).then(() => toast("File removed", "success"))
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FeedbackField({
  d,
  field,
  label,
  hint,
  max,
  pending,
  onSave,
}: {
  d: DeliverableWithFiles;
  field: "internal_feedback" | "creator_feedback";
  label: string;
  hint: string;
  max: number;
  pending: boolean;
  onSave: (patch: DeliverablePatch, done: string) => void;
}) {
  const [value, setValue] = useState(d[field] ?? "");
  return (
    <div className="space-y-3">
      <Field label={label} hint={hint}>
        {(c) => (
          <Textarea
            {...c}
            rows={4}
            maxLength={max}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
      </Field>
      <Button
        variant="solid"
        fullWidth
        loading={pending}
        disabled={value === (d[field] ?? "")}
        onClick={() => onSave({ [field]: value.trim() || null }, "Saved")}
      >
        Save
      </Button>
    </div>
  );
}
