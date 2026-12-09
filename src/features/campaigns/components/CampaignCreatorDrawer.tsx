import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/IconButton";
import { Input, Textarea } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import { Detail } from "@/features/leads/components/parts";
import type { ProjectRow } from "@/features/projects/api";
import { formatDate } from "@/lib/format";
import {
  useDeleteSample,
  useMarkContracted,
  useRemoveCampaignCreator,
  useSetCcStatus,
  useUpdateCampaignCreator,
  useUploadSample,
  type CampaignCreator,
} from "../api";
import { ADMIN_NEXT, canDrop, capitalise } from "../format";
import {
  campaignCreatorSchema,
  signedOnSchema,
  type CampaignCreatorInput,
  type CampaignCreatorValues,
} from "../schemas";
import { SampleImage } from "./parts";

const MAX_SAMPLES = 3;

type Props = { project: ProjectRow; row: CampaignCreator | null; onClose: () => void };

export function CampaignCreatorDrawer({ project, row, onClose }: Props) {
  return (
    <Dialog
      variant="drawer"
      title={row?.creators?.code ?? "Creator"}
      open={Boolean(row)}
      onOpenChange={(open) => !open && onClose()}
    >
      {row && <RowDetail key={row.id} project={project} row={row} onClose={onClose} />}
    </Dialog>
  );
}

function RowDetail({
  project,
  row,
  onClose,
}: {
  project: ProjectRow;
  row: CampaignCreator;
  onClose: () => void;
}) {
  const c = row.creators;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <StatusBadge status={row.status} />
        <span>
          {[
            c?.city,
            c?.niches.map(capitalise).join(", "),
            c?.follower_range,
            c?.engagement_rate === null || c?.engagement_rate === undefined
              ? null
              : `${c.engagement_rate}% ER`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
      <Actions project={project} row={row} onClose={onClose} />
      <Samples projectId={project.id} row={row} />
      <EditForm projectId={project.id} row={row} />
      <dl>
        <Detail label="Brand decided">
          {row.brand_decided_at ? formatDate(row.brand_decided_at) : "—"}
        </Detail>
        <Detail label="Invited">{row.invited_at ? formatDate(row.invited_at) : "—"}</Detail>
        <Detail label="Answered">{row.responded_at ? formatDate(row.responded_at) : "—"}</Detail>
        <Detail label="Agreement signed">
          {row.contracted_at ? formatDate(row.contracted_at) : "—"}
        </Detail>
      </dl>
    </div>
  );
}

function Actions({
  project,
  row,
  onClose,
}: {
  project: ProjectRow;
  row: CampaignCreator;
  onClose: () => void;
}) {
  const setStatus = useSetCcStatus(project.id);
  const remove = useRemoveCampaignCreator(project.id);
  const contract = useMarkContracted(project.id);
  const toast = useToast();
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [signedOn, setSignedOn] = useState(format(new Date(), "yyyy-MM-dd"));
  const [dateError, setDateError] = useState<string>();
  const move = (to: CampaignCreator["status"], done: string) =>
    setStatus.mutate(
      { id: row.id, to },
      {
        onSuccess: () => toast(done, "success"),
        onError: () => toast("That move is not allowed now.", "danger"),
      },
    );
  const next = ADMIN_NEXT[row.status] ?? [];

  return (
    <section aria-label="Next step" className="space-y-3 rounded-lg bg-inset p-4">
      {row.status === "suggested" && (
        <>
          <p className="text-sm text-muted">
            Hidden from the brand. Share it from the Creators tab.
          </p>
          <ConfirmButton
            trigger={
              <Button variant="danger" size="sm">
                Remove from campaign
              </Button>
            }
            title="Remove from this campaign?"
            description="The creator and their samples leave this campaign."
            confirmLabel="Remove"
            errorText="Could not remove. Try again."
            onConfirm={() =>
              remove.mutateAsync(row).then(() => {
                toast("Removed", "success");
                onClose();
              })
            }
          />
        </>
      )}
      {row.status === "shortlisted" && (
        <>
          <p className="text-sm text-muted">The brand is deciding.</p>
          <Button
            variant="outline"
            size="sm"
            loading={setStatus.isPending}
            onClick={() => move("suggested", "Taken back from the brand")}
          >
            Take back from brand
          </Button>
        </>
      )}
      {row.status === "brand_approved" && (
        <p className="text-sm text-muted">
          Approved by the brand. Use “Invite approved” on the Creators tab.
        </p>
      )}
      {row.status === "brand_passed" && <p className="text-sm text-muted">The brand passed.</p>}
      {row.status === "invited" && (
        <p className="text-sm text-muted">Waiting for the creator to answer.</p>
      )}
      {row.status === "declined" && <p className="text-sm text-muted">The creator declined.</p>}
      {row.status === "accepted" && (
        <form
          noValidate
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = signedOnSchema.safeParse(signedOn);
            if (!parsed.success) return setDateError(parsed.error.issues[0]?.message);
            setDateError(undefined);
            contract.mutate(
              { id: row.id, signedOn: parsed.data },
              {
                onSuccess: (n) => toast(`Contracted · ${n} deliverables created`, "success"),
                onError: () => toast("Could not mark contracted. Try again.", "danger"),
              },
            );
          }}
        >
          <p className="text-sm text-muted">
            Accepted. Mark contracted once the creator agreement (incl. non-circumvention) is
            signed.
          </p>
          <Field label="Agreement signed on" error={dateError}>
            {(ctl) => (
              <Input
                {...ctl}
                type="date"
                value={signedOn}
                max={format(new Date(), "yyyy-MM-dd")}
                onChange={(e) => setSignedOn(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" variant="solid" size="sm" loading={contract.isPending}>
            Mark contracted
          </Button>
        </form>
      )}
      {next.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {next.map((to) => (
            <Button
              key={to}
              variant={to === "changes_requested" ? "outline" : "solid"}
              size="sm"
              loading={setStatus.isPending && setStatus.variables?.to === to}
              disabled={setStatus.isPending}
              onClick={() => move(to, `Moved to ${statusLabel(to)}`)}
            >
              {statusLabel(to)}
            </Button>
          ))}
        </div>
      )}
      {["posted", "reported", "paid", "dropped"].includes(row.status) && next.length === 0 && (
        <p className="text-sm text-muted">{statusLabel(row.status)}.</p>
      )}
      {row.status !== "suggested" && canDrop(row.status) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {confirmDrop ? (
            <>
              <span className="text-sm">Drop this creator? It is logged.</span>
              <Button
                variant="danger"
                size="sm"
                loading={setStatus.isPending}
                onClick={() => move("dropped", "Dropped")}
              >
                Drop
              </Button>
              <Button variant="quiet" size="sm" onClick={() => setConfirmDrop(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="quiet" size="sm" onClick={() => setConfirmDrop(true)}>
              Drop creator
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function Samples({ projectId, row }: { projectId: string; row: CampaignCreator }) {
  const upload = useUploadSample(projectId);
  const remove = useDeleteSample(projectId);
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const samples = row.campaign_creator_samples;
  return (
    <section className="space-y-2">
      <div>
        <h3 className="font-sans text-sm font-bold tracking-body">Samples for the brand</h3>
        <p className="text-[13px] text-muted">
          Images only, no face before contract. Metadata is removed and “Mira.” is added on upload.
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {samples.map((s, i) => (
          <div key={s.id} className="relative">
            <SampleImage path={s.storage_path} label={`Sample ${i + 1}`} className="aspect-[4/5]" />
            <ConfirmButton
              trigger={
                <IconButton
                  aria-label={`Delete sample ${i + 1}`}
                  className="absolute top-1 right-1 bg-surface/90"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </IconButton>
              }
              title={`Delete sample ${i + 1}?`}
              description="The image is deleted for good."
              confirmLabel="Delete"
              errorText="Could not delete. Try again."
              onConfirm={() => remove.mutateAsync(s)}
            />
          </div>
        ))}
        {samples.length < MAX_SAMPLES && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={upload.isPending}
            className="grid aspect-[4/5] cursor-pointer place-items-center rounded-md border border-dashed border-border text-muted hover:text-text disabled:opacity-50"
          >
            <span className="flex flex-col items-center gap-1 text-xs font-semibold">
              <ImagePlus aria-hidden="true" className="size-5" />
              {upload.isPending ? "Uploading…" : "Add sample"}
            </span>
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          upload.mutate(
            { ccId: row.id, file },
            {
              onSuccess: () => toast("Sample added", "success"),
              onError: (err) =>
                toast(
                  err.message === "size"
                    ? "Images up to 10 MB."
                    : err.message === "type"
                      ? "Use a JPG, PNG or WebP image."
                      : "Could not upload. Try again.",
                  "danger",
                ),
            },
          );
        }}
      />
    </section>
  );
}

function EditForm({ projectId, row }: { projectId: string; row: CampaignCreator }) {
  const update = useUpdateCampaignCreator(projectId);
  const toast = useToast();
  const toText = (v: string | number | null) => (v === null ? "" : String(v));
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<CampaignCreatorInput, unknown, CampaignCreatorValues>({
    resolver: zodResolver(campaignCreatorSchema),
    defaultValues: {
      creator_fee: toText(row.creator_fee),
      deliverables_summary: row.deliverables_summary ?? "",
      post_by: row.post_by ?? "",
      promo_code: row.promo_code ?? "",
      brief_override: row.brief_override ?? "",
      notes_internal: row.notes_internal ?? "",
    },
  });
  const onSubmit = handleSubmit((values) =>
    update.mutate(
      { id: row.id, values },
      {
        onSuccess: () => {
          reset({
            creator_fee: toText(values.creator_fee),
            deliverables_summary: values.deliverables_summary ?? "",
            post_by: values.post_by ?? "",
            promo_code: values.promo_code ?? "",
            brief_override: values.brief_override ?? "",
            notes_internal: values.notes_internal ?? "",
          });
          toast("Saved", "success");
        },
        onError: () => toast("Could not save. Try again.", "danger"),
      },
    ),
  );
  return (
    <form noValidate onSubmit={onSubmit} className="space-y-3">
      <h3 className="font-sans text-sm font-bold tracking-body">Terms</h3>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Creator fee (PKR)" error={errors.creator_fee?.message}>
          {(c) => <Input {...c} inputMode="numeric" {...register("creator_fee")} />}
        </Field>
        <Field label="Post by" error={errors.post_by?.message}>
          {(c) => <Input {...c} type="date" {...register("post_by")} />}
        </Field>
      </div>
      <Field
        label="Deliverables"
        hint="For example: 1 reel + 3 stories. Deliverables are created from this on contract."
        error={errors.deliverables_summary?.message}
      >
        {(c) => <Input {...c} maxLength={200} {...register("deliverables_summary")} />}
      </Field>
      <Field label="Promo code" error={errors.promo_code?.message}>
        {(c) => <Input {...c} maxLength={40} className="uppercase" {...register("promo_code")} />}
      </Field>
      <Field
        label="Brief for this creator"
        hint="Shown to the creator with the invite."
        error={errors.brief_override?.message}
      >
        {(c) => <Textarea {...c} rows={3} maxLength={4000} {...register("brief_override")} />}
      </Field>
      <Field
        label="Mira only notes"
        hint="Never shown to the brand or the creator."
        error={errors.notes_internal?.message}
      >
        {(c) => <Textarea {...c} rows={3} maxLength={4000} {...register("notes_internal")} />}
      </Field>
      <Button
        type="submit"
        variant="solid"
        fullWidth
        loading={update.isPending}
        disabled={!isDirty}
      >
        Save
      </Button>
    </form>
  );
}
