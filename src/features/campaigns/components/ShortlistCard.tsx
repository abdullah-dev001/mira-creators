import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Chip";
import { MoneyText } from "@/components/ui/MoneyText";
import { cn } from "@/lib/cn";
import type { Decision, ShortlistCard as Card } from "../api";
import { brandStatusLabel, capitalise } from "../format";
import { SampleImage, SamplePlaceholder, Stat } from "./parts";

type Props = {
  card: Card;
  layout: "grid" | "stack";
  onDecide: (decision: Decision) => void;
};

/** One anonymized creator: only what brand_shortlist() returns. */
export function ShortlistCard({ card, layout, onDecide }: Props) {
  const niches = card.niches
    .slice(0, 2)
    .map(capitalise)
    .join(layout === "stack" ? " & " : ", ");
  const where = [niches || null, card.city].filter(Boolean).join(" · ");
  const stats = (
    <dl className={cn("grid grid-cols-3", layout === "stack" ? "gap-2" : "gap-3")}>
      {(
        [
          ["Followers", card.follower_range ?? "—"],
          ["Engagement", card.engagement_band ?? "—"],
          ["Women", card.audience_women_pct === null ? "—" : `${card.audience_women_pct}%`],
        ] as const
      ).map(([label, value]) =>
        layout === "stack" ? (
          <div key={label} className="rounded-lg bg-inset px-3 py-2.5">
            <Stat label={label} value={value} />
          </div>
        ) : (
          <Stat key={label} label={label} value={value} />
        ),
      )}
    </dl>
  );

  if (layout === "stack") {
    const [first] = card.sample_paths;
    return (
      <article
        aria-label={`Creator ${card.code}`}
        className="overflow-hidden rounded-2xl border border-border bg-surface"
      >
        <div className="relative">
          {first ? (
            <SampleImage
              path={first}
              label={`Sample 1 by creator ${card.code}`}
              className="aspect-[16/10] rounded-none"
              large
            />
          ) : (
            <SamplePlaceholder className="aspect-[16/10] rounded-none" large />
          )}
          <span className="absolute top-3 left-3 rounded-sm bg-bg/85 px-2 py-1 text-xs font-semibold text-text">
            Sample 1
          </span>
        </div>
        <div className="space-y-4 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-sans text-2xl font-bold tracking-body">{card.code}</h2>
            <p className="truncate text-sm text-muted">{where}</p>
          </div>
          {stats}
          <dl className="space-y-1.5 text-sm">
            {card.creator_fee !== null && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Creator fee</dt>
                <dd className="font-bold">
                  <MoneyText amount={card.creator_fee} />
                </dd>
              </div>
            )}
            {card.deliverables_summary && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Deliverables</dt>
                <dd className="text-right">{card.deliverables_summary}</dd>
              </div>
            )}
          </dl>
          <Actions card={card} onDecide={onDecide} size="lg" />
        </div>
      </article>
    );
  }

  const thumbs = card.sample_paths.slice(0, 3);
  return (
    <article
      aria-label={`Creator ${card.code}`}
      className="space-y-3 rounded-xl border border-border bg-surface p-4"
    >
      <div className="grid grid-cols-3 gap-2">
        {thumbs.map((path, i) => (
          <SampleImage
            key={path}
            path={path}
            label={`Sample ${i + 1} by creator ${card.code}`}
            className="aspect-[7/8]"
          />
        ))}
        {Array.from({ length: 3 - thumbs.length }, (_, i) => (
          <SamplePlaceholder key={i} className="aspect-[7/8]" />
        ))}
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-sans text-lg font-bold tracking-body">Creator {card.code}</h2>
        <p className="truncate text-[13px] font-semibold">{where}</p>
      </div>
      {stats}
      <p className="text-[13px] text-muted">
        {card.deliverables_summary}
        {card.deliverables_summary && card.creator_fee !== null ? " · " : ""}
        {card.creator_fee !== null && (
          <span className="font-bold text-text">
            <MoneyText amount={card.creator_fee} />
          </span>
        )}
      </p>
      <Actions card={card} onDecide={onDecide} size="md" />
    </article>
  );
}

function Actions({
  card,
  onDecide,
  size,
}: {
  card: Card;
  onDecide: (d: Decision) => void;
  size: "md" | "lg";
}) {
  const label = `creator ${card.code}`;
  if (card.status === "shortlisted") {
    return (
      <div className="flex gap-2">
        <Button
          variant="solid"
          size={size}
          className="flex-1"
          aria-label={`Approve ${label}`}
          onClick={() => onDecide("approve")}
        >
          Approve
        </Button>
        <Button
          variant="outline"
          size={size}
          className={size === "lg" ? "flex-1" : undefined}
          aria-label={`Pass on ${label}`}
          onClick={() => onDecide("pass")}
        >
          Pass
        </Button>
      </div>
    );
  }
  if (card.status === "brand_approved" || card.status === "brand_passed") {
    const approved = card.status === "brand_approved";
    return (
      <div className="flex gap-2">
        <p
          role="status"
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-semibold",
            size === "lg" ? "h-[52px]" : "h-11",
            approved ? "bg-success/15 text-success" : "bg-inset text-muted",
          )}
        >
          {approved && <Check aria-hidden="true" className="size-4" />}
          {approved ? "Approved" : "Passed"}
        </p>
        <Button
          variant="outline"
          size={size}
          aria-label={`Undo choice for ${label}`}
          onClick={() => onDecide("undo")}
        >
          Undo
        </Button>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <Badge tone={["declined", "dropped"].includes(card.status) ? "muted" : "success"}>
        {brandStatusLabel(card.status)}
      </Badge>
      Mira takes it from here.
    </p>
  );
}
