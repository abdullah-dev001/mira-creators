import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { statusLabel } from "@/components/ui/status";
import { useToast } from "@/components/ui/toast-context";
import {
  BRAND_SERVICE_STATUSES,
  useBrandServices,
  useSaveTeaser,
  useServices,
  useSetBrandService,
  type BrandServiceStatus,
  type Service,
  type ServiceTeaser,
} from "../api";
import { FALLBACK_TEASER } from "../copy";

/** Admin → brand drawer → Services: status per service, teaser for locked ones. */
export function AdminBrandServices({ brandId }: { brandId: string }) {
  const catalog = useServices();
  const current = useBrandServices(brandId);
  const setStatus = useSetBrandService(brandId);
  const toast = useToast();
  const [editing, setEditing] = useState<Service | null>(null);

  if (catalog.isPending || current.isPending) {
    return (
      <div role="status" aria-label="Loading services" className="space-y-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14" />
        ))}
      </div>
    );
  }
  if (catalog.isError || current.isError) {
    return (
      <EmptyState
        title="Could not load services."
        action={
          <Button variant="outline" size="sm" onClick={() => current.refetch()}>
            Try again
          </Button>
        }
      />
    );
  }

  const statusOf = new Map(current.data.services.map((s) => [s.service_key, s.status]));
  const teaserOf = new Map(current.data.teasers.map((t) => [t.service_key, t]));

  return (
    <>
      <ul className="divide-y divide-border rounded-md border border-border">
        {catalog.data.map((s) => {
          const status = statusOf.get(s.key);
          const teaser = teaserOf.get(s.key);
          return (
            <li key={s.key} className="space-y-2 p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-sm font-semibold">{s.name}</span>
                <Select
                  aria-label={`${s.name} status`}
                  value={status ?? ""}
                  disabled={setStatus.isPending}
                  className="w-32 shrink-0"
                  onChange={(e) => {
                    const next = e.target.value as BrandServiceStatus;
                    if (!next) return;
                    setStatus.mutate(
                      { service: s.key, status: next },
                      {
                        onSuccess: () => toast(`${s.name}: ${statusLabel(next)}`, "success"),
                        onError: () => toast("Could not change the service. Try again.", "danger"),
                      },
                    );
                  }}
                >
                  {!status && <option value="">Locked</option>}
                  {BRAND_SERVICE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {statusLabel(st)}
                    </option>
                  ))}
                </Select>
              </div>
              {status !== "active" && (
                <div className="flex items-center justify-between gap-3 text-xs text-muted">
                  <span className="min-w-0 truncate">
                    {teaser
                      ? `${teaser.is_visible ? "" : "Hidden · "}${teaser.headline || teaser.body || "—"}`
                      : "Default teaser"}
                  </span>
                  <Button variant="quiet" size="sm" onClick={() => setEditing(s)}>
                    Edit teaser
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Dialog
        title={editing ? `Teaser: ${editing.name}` : "Teaser"}
        description="Shown to this brand on the locked card. Leave empty to use the default copy."
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        {editing && (
          <TeaserForm
            key={editing.key}
            brandId={brandId}
            service={editing}
            teaser={teaserOf.get(editing.key) ?? null}
            onDone={() => setEditing(null)}
          />
        )}
      </Dialog>
    </>
  );
}

function TeaserForm({
  brandId,
  service,
  teaser,
  onDone,
}: {
  brandId: string;
  service: Service;
  teaser: ServiceTeaser | null;
  onDone: () => void;
}) {
  const save = useSaveTeaser(brandId);
  const toast = useToast();
  const [headline, setHeadline] = useState(teaser?.headline ?? "");
  const [body, setBody] = useState(teaser?.body ?? "");
  const [visible, setVisible] = useState(teaser?.is_visible ?? true);
  const fallback = FALLBACK_TEASER[service.key];

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          {
            service: service.key,
            headline: headline.trim() || null,
            body: body.trim() || null,
            is_visible: visible,
          },
          {
            onSuccess: () => {
              toast("Teaser saved", "success");
              onDone();
            },
            onError: () => toast("Could not save the teaser. Try again.", "danger"),
          },
        );
      }}
    >
      <Field label="Headline" hint={`Default: ${fallback.headline}`}>
        {(c) => (
          <Input
            {...c}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={80}
          />
        )}
      </Field>
      <Field label="Body" hint="e.g. You got 340 DMs this month; the average reply took 5 hours.">
        {(c) => (
          <Textarea
            {...c}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={240}
            placeholder={fallback.body}
          />
        )}
      </Field>
      <Switch
        label="Show this teaser to the brand"
        checked={visible}
        onCheckedChange={setVisible}
      />
      <Button type="submit" variant="solid" fullWidth loading={save.isPending}>
        Save teaser
      </Button>
    </form>
  );
}
