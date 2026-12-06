import { BarChart3, CheckCircle2, FileText, Receipt } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BRAND_WHATSAPP_URL } from "@/lib/constants";

const FEATURES = [
  { icon: CheckCircle2, title: "Approvals", text: "Creator shortlists, ready for your yes." },
  { icon: FileText, title: "Drafts", text: "Review every post before it goes live." },
  { icon: BarChart3, title: "Reports", text: "Views, engagement and promo-code sales." },
  { icon: Receipt, title: "Invoices", text: "Creator fees and our fee, line by line." },
];

const SHORTLIST = [
  { code: "LH-07", meta: "25K–50K · 5.2% eng.", approved: true },
  { code: "KH-12", meta: "10K–25K · 6.8% eng.", approved: false },
];

function DashboardMock() {
  return (
    <figure
      aria-label="Example of the approvals screen in the Mira dashboard"
      className="rounded-2xl border border-aubergine bg-charcoal p-5 text-cream shadow-pop sm:p-6"
    >
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-cream/70">Approvals</span>
        <span className="rounded-full bg-blush px-2.5 py-1 text-xs font-semibold text-aubergine">
          2 waiting
        </span>
      </div>
      <ul className="mt-4 space-y-2.5">
        {SHORTLIST.map((c) => (
          <li
            key={c.code}
            className="flex items-center justify-between gap-3 rounded-lg bg-cream/[0.07] p-3.5"
          >
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold">{c.code}</span>
              <span className="block truncate text-xs text-cream/70">{c.meta}</span>
            </span>
            {c.approved ? (
              <span className="rounded-md bg-blush/20 px-3 py-1.5 text-xs font-semibold text-blush">
                Approved
              </span>
            ) : (
              <span className="flex gap-1.5" aria-hidden>
                <span className="rounded-md border border-cream/25 px-3 py-1.5 text-xs font-semibold">
                  Pass
                </span>
                <span className="rounded-md bg-blush px-3 py-1.5 text-xs font-semibold text-aubergine">
                  Approve
                </span>
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[
          ["Views", "Live"],
          ["Codes used", "Per creator"],
          ["Invoice", "Advance paid"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-cream/[0.07] p-3">
            <p className="text-[11px] text-cream/70">{label}</p>
            <p className="mt-1 text-[13px] font-semibold">{value}</p>
          </div>
        ))}
      </div>
    </figure>
  );
}

export function Platform() {
  return (
    <section aria-labelledby="platform-title" id="platform">
      <Container className="grid items-center gap-10 py-14 sm:py-24 lg:grid-cols-2 lg:gap-14">
        <div className="min-w-0">
          <SectionHeading
            id="platform-title"
            eyebrow="Your campaign dashboard"
            title="Every campaign, report and invoice in one place."
            lead="Approve creators and drafts, see results and keep every invoice. Free with every campaign. Install it on your phone or laptop."
          />
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 70}>
                <Card className="flex h-full gap-3.5 p-4">
                  <Icon
                    size={20}
                    strokeWidth={1.8}
                    aria-hidden
                    className="mt-0.5 shrink-0 text-plum"
                  />
                  <div>
                    <h3 className="font-sans text-base font-semibold tracking-body text-charcoal">
                      {title}
                    </h3>
                    <p className="mt-0.5 text-sm leading-normal text-ink-muted">{text}</p>
                  </div>
                </Card>
              </Reveal>
            ))}
          </ul>
          <Reveal delay={200} className="mt-7">
            <ButtonLink href={BRAND_WHATSAPP_URL} variant="secondary">
              Start a campaign
            </ButtonLink>
          </Reveal>
        </div>
        <Reveal delay={150} className="min-w-0">
          <DashboardMock />
        </Reveal>
      </Container>
    </section>
  );
}
