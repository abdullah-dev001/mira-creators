import { ArrowRight, Lock, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/toast-context";
import { cn } from "@/lib/cn";
import {
  useMyServices,
  useRequestDemo,
  useRequestedServices,
  useServices,
  type Service,
  type ServiceKey,
} from "../api";
import { ALREADY_REQUESTED, FALLBACK_TEASER, REQUEST_SENT } from "../copy";

type Locked = { service: Service; headline: string; body: string; cta: string };

/** Active services + locked upsell cards for the signed-in brand. `compact` = home panel. */
export function BrandServices({ compact = false }: { compact?: boolean }) {
  const catalog = useServices();
  const mine = useMyServices();
  // If this one fails the buttons stay: the database still refuses a duplicate request.
  const requested = useRequestedServices();
  const [requesting, setRequesting] = useState<Locked | null>(null);

  if (catalog.isPending || mine.isPending || requested.isPending) {
    return (
      <div role="status" aria-label="Loading services" className="space-y-2">
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
        <Skeleton className="h-24" />
      </div>
    );
  }
  if (catalog.isError || mine.isError) {
    return (
      <EmptyState
        title="Could not load your services."
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              catalog.refetch();
              mine.refetch();
            }}
          >
            Try again
          </Button>
        }
      />
    );
  }

  // Active and paused services are the brand's own; ended ones can be bought again (locked card).
  const statusOf = new Map(
    mine.data.services
      .filter((s) => s.status === "active" || s.status === "paused")
      .map((s) => [s.service_key, s.status]),
  );
  const activeKeys = new Set(statusOf.keys());
  const teasers = new Map(mine.data.teasers.map((t) => [t.service_key, t]));
  const active = catalog.data.filter((s) => activeKeys.has(s.key));
  const locked: Locked[] = catalog.data
    .filter((s) => !activeKeys.has(s.key))
    .map((service) => {
      const t = teasers.get(service.key);
      const fallback = FALLBACK_TEASER[service.key];
      return {
        service,
        headline: t?.headline || fallback.headline,
        body: t?.body || fallback.body,
        cta: fallback.cta,
      };
    })
    // Cards with a written teaser first: they are about this brand.
    .sort((a, b) => Number(teasers.has(b.service.key)) - Number(teasers.has(a.service.key)));
  const shown = compact ? locked.slice(0, 3) : locked;

  return (
    <div className="space-y-5">
      <section aria-labelledby="active-services" className="space-y-2">
        <h3 id="active-services" className="text-[13px] text-muted">
          With Mira
        </h3>
        {active.length === 0 ? (
          <p className="rounded-md bg-inset px-3 py-3 text-sm text-muted">
            No active services yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {active.map((s) => (
              <li
                key={s.key}
                className="flex min-h-11 items-center justify-between gap-3 rounded-md bg-inset px-3 py-2.5 text-sm"
              >
                <span className="font-semibold">{s.name}</span>
                {statusOf.get(s.key) === "paused" ? (
                  <span className="text-xs font-bold text-muted">Paused</span>
                ) : (
                  <span className="text-xs font-bold text-success">Active</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {shown.length > 0 && (
        <section aria-labelledby="available-services" className="space-y-2">
          <h3 id="available-services" className="text-[13px] text-muted">
            Available for you
          </h3>
          <ul className={cn("grid gap-2", !compact && "sm:grid-cols-2")}>
            {shown.map((l) => (
              <li key={l.service.key}>
                <LockedCard
                  locked={l}
                  requested={requested.data?.includes(l.service.key) ?? false}
                  onRequest={() => setRequesting(l)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <RequestSheet locked={requesting} onClose={() => setRequesting(null)} />
    </div>
  );
}

function LockedCard({
  locked,
  requested,
  onRequest,
}: {
  locked: Locked;
  requested: boolean;
  onRequest: () => void;
}) {
  return (
    <div className="flex h-full items-start gap-3 rounded-xl border border-dashed border-border p-4">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-md bg-inset text-muted"
      >
        <Lock className="size-4" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-bold">{locked.headline}</p>
        <p className="text-[13px] leading-relaxed text-muted">{locked.body}</p>
        {requested ? (
          <p className="pt-1 text-[13px] text-muted">
            Requested ✓ · We'll message you within a day
          </p>
        ) : (
          <button
            type="button"
            onClick={onRequest}
            aria-label={`${locked.cta}: ${locked.service.name}`}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-[13px] font-bold text-accent hover:underline sm:min-h-8"
          >
            {locked.cta}
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function RequestSheet({ locked, onClose }: { locked: Locked | null; onClose: () => void }) {
  return (
    <Dialog
      title={locked ? locked.service.name : "Request"}
      description="Mira will message you on WhatsApp to show you how it works. No commitment."
      open={Boolean(locked)}
      onOpenChange={(open) => !open && onClose()}
    >
      {locked && (
        <RequestForm key={locked.service.key} service={locked.service.key} onDone={onClose} />
      )}
    </Dialog>
  );
}

const MAX_MESSAGE = 1000;

function RequestForm({ service, onDone }: { service: ServiceKey; onDone: () => void }) {
  const [message, setMessage] = useState("");
  const request = useRequestDemo();
  const toast = useToast();
  const tooLong = message.length > MAX_MESSAGE;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (tooLong) return;
        request.mutate(
          { service, message },
          {
            onSuccess: (r) => {
              toast(r === "already" ? ALREADY_REQUESTED : REQUEST_SENT, "success");
              onDone();
            },
            onError: () => toast("Could not send the request. Try again.", "danger"),
          },
        );
      }}
    >
      <Field
        label="Anything we should know? (optional)"
        error={tooLong ? `Keep it under ${MAX_MESSAGE} characters` : undefined}
      >
        {(c) => (
          <Textarea
            {...c}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            maxLength={MAX_MESSAGE}
          />
        )}
      </Field>
      <Button type="submit" variant="solid" fullWidth loading={request.isPending}>
        Send request
      </Button>
    </form>
  );
}

/** The "Your services" card on brand home. */
export function ServicesPanel() {
  return (
    <Card variant="surface" className="space-y-4">
      <h2 className="flex items-center gap-2 font-sans text-[17px] font-bold">
        <Sparkles aria-hidden="true" className="size-4 text-muted" />
        Your services
      </h2>
      <BrandServices compact />
    </Card>
  );
}
