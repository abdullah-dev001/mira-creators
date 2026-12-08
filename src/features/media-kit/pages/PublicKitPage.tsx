import { IdCard } from "lucide-react";
import { useParams } from "react-router";
import { Logo } from "@/components/brand/Logo";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { usePublicKit, type PublicKit } from "../api";
import { cap, engagementText, platformsText } from "../format";

// Fixed title and description: never the creator code, name, campaigns or brands. The page is
// served from the noindex app shell (no per-kit Open Graph tags, no per-kit image).
const TITLE = "Creator media kit · Mira Creators";
const DESCRIPTION = "A creator media kit shared through Mira Creators.";

/** Public media kit at /kit/:token. Shows only fields the creator switched on. */
export function Component() {
  const { token = "" } = useParams();
  const kit = usePublicKit(token);
  useDocumentMeta(TITLE, DESCRIPTION);

  return (
    <div className="min-h-dvh bg-cream text-charcoal">
      <meta name="robots" content="noindex, nofollow, noarchive" />
      <meta name="referrer" content="no-referrer" />
      <main className="mx-auto max-w-xl px-5 py-8 sm:py-14">
        <div className="mb-8">
          <Logo />
        </div>
        {kit.isPending && kit.fetchStatus !== "idle" ? (
          <div role="status" aria-label="Loading media kit" className="space-y-4">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="h-64" />
          </div>
        ) : kit.isError ? (
          <Message text="Could not load this media kit. Check your connection and try again." />
        ) : !kit.data ? (
          <Message text="This media kit link is not available. It may have been turned off or replaced." />
        ) : (
          <KitView kit={kit.data} />
        )}
        <p className="mt-10 text-sm text-charcoal/70">
          Brands book creators through{" "}
          <a href="/" className="font-semibold text-aubergine underline underline-offset-2">
            Mira Creators
          </a>
          .
        </p>
      </main>
    </div>
  );
}

function Message({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-aubergine/15 bg-blush/25 px-5 py-12 text-center">
      <IdCard aria-hidden="true" className="size-6 text-aubergine/60" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

function KitView({ kit: k }: { kit: PublicKit }) {
  const stats = [
    { label: "Followers", value: k.follower_range },
    { label: "Engagement", value: engagementText(k.engagement_rate) },
    { label: "Women in audience", value: k.audience_women_pct !== null ? `${k.audience_women_pct}%` : null },
    { label: "Tier", value: k.tier && cap(k.tier) },
  ].filter((s) => s.value);
  const rows = [
    { label: "City", value: k.city },
    { label: "Niches", value: k.niches?.length ? k.niches.map(cap).join(", ") : null },
    { label: "Content", value: k.content_styles?.length ? k.content_styles.map(cap).join(", ") : null },
    { label: "Platforms", value: platformsText(k.platforms) },
    { label: "Top cities", value: k.audience_top_cities?.length ? k.audience_top_cities.join(", ") : null },
  ].filter((r) => r.value);

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold tracking-[0.12em] text-aubergine/70 uppercase">Media kit</p>
        <h1 className="font-serif text-[40px] leading-[1.05] tracking-heading text-aubergine break-words">
          {k.display_name || "Creator"}
        </h1>
        {k.headline && <p className="text-lg">{k.headline}</p>}
      </header>
      {stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-blush/25 p-4">
              <dt className="text-[13px] text-charcoal/70">{s.label}</dt>
              <dd className="mt-1 font-serif text-2xl text-aubergine">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {rows.length > 0 && (
        <dl className="divide-y divide-aubergine/10 rounded-xl bg-blush/25 px-4">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 py-3 text-sm">
              <dt className="text-charcoal/70">{r.label}</dt>
              <dd className="min-w-0 break-words">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {k.contact_line && (
        <p className="rounded-xl border border-aubergine/15 p-4 text-sm break-words">
          <span className="font-semibold">Contact: </span>
          {k.contact_line}
        </p>
      )}
    </article>
  );
}
