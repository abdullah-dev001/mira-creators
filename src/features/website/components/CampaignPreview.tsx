import { Check } from "lucide-react";

const STAGES = ["Brief", "Shortlist", "Drafts", "Posting", "Report"] as const;
const CURRENT_STAGE = 3; // "Posting"

const CREATORS = [
  { code: "LH-07", status: "Posted" },
  { code: "KH-12", status: "Draft approved" },
  { code: "IS-03", status: "Draft in review" },
] as const;

/** Static mock of the brand dashboard. Decorative example, no real data. */
export function CampaignPreview() {
  return (
    <figure
      aria-label="Example of a campaign in the Mira dashboard"
      className="rounded-2xl border border-aubergine bg-charcoal p-5 text-cream shadow-pop sm:p-6"
    >
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-cream/70">Example campaign</span>
        <span className="rounded-full bg-blush px-2.5 py-1 text-xs font-semibold text-aubergine">
          Live
        </span>
      </div>
      <p className="mt-3 font-serif text-h3 font-semibold tracking-heading">Summer Lawn Launch</p>
      <p className="mt-1.5 text-[13px] text-cream/70">8 creators · Instagram + TikTok</p>

      <ol className="mt-5 grid grid-cols-5 gap-1.5" aria-label="Campaign stages">
        {STAGES.map((stage, i) => (
          <li key={stage} className="min-w-0">
            <span
              className={
                i < CURRENT_STAGE
                  ? "block h-1.5 rounded-full bg-blush"
                  : i === CURRENT_STAGE
                    ? "block h-1.5 rounded-full bg-blush/45"
                    : "block h-1.5 rounded-full bg-cream/15"
              }
            />
            <span
              className={
                "mt-2 block truncate text-[11px] font-medium sm:text-xs " +
                (i <= CURRENT_STAGE ? "text-cream" : "text-cream/60")
              }
            >
              {stage}
            </span>
          </li>
        ))}
      </ol>

      <ul className="mt-5 divide-y divide-cream/10 rounded-lg bg-cream/[0.07]">
        {CREATORS.map((c) => (
          <li key={c.code} className="flex items-center justify-between gap-3 px-3.5 py-3">
            <span className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-aubergine font-serif text-xs font-semibold text-blush">
                {c.code.slice(0, 2)}
              </span>
              <span className="text-[15px] font-semibold">{c.code}</span>
            </span>
            <span className="flex items-center gap-1.5 text-[13px] text-cream/80">
              {c.status === "Posted" && <Check size={14} aria-hidden className="text-blush" />}
              {c.status}
            </span>
          </li>
        ))}
      </ul>

      <dl className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="rounded-lg bg-cream/[0.07] p-3.5">
          <dt className="text-xs text-cream/70">Creator fees</dt>
          <dd className="mt-1.5 text-[15px] font-semibold">Paid in full</dd>
        </div>
        <div className="rounded-lg bg-cream/[0.07] p-3.5">
          <dt className="text-xs text-cream/70">Mira fee</dt>
          <dd className="mt-1.5 text-[15px] font-semibold">Separate line</dd>
        </div>
      </dl>
    </figure>
  );
}
