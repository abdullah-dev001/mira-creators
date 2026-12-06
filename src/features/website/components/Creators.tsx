import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CREATOR_WHATSAPP_URL } from "@/lib/constants";
import { SAMPLE_CREATORS } from "../content";

export function Creators() {
  return (
    <section aria-labelledby="creators-title" id="creators" className="bg-blush">
      <Container className="py-14 sm:py-[88px]">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <SectionHeading
            id="creators-title"
            eyebrow="Our creators"
            title="Fashion and skincare creators who move product."
            className="max-w-[640px]"
            lead="Brands see every creator as a code with real numbers: niche, city, follower range and engagement."
          />
          <ButtonLink href={CREATOR_WHATSAPP_URL}>Join as a creator</ButtonLink>
        </div>
        <ul className="mt-11 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {SAMPLE_CREATORS.map((c) => (
            <li key={c.code} className="rounded-[18px] bg-cream p-4 sm:p-[22px]">
              <div className="flex size-14 items-center justify-center rounded-full bg-aubergine font-serif text-[22px] font-semibold text-blush">
                {c.code.slice(0, 2)}
              </div>
              <p className="mt-4 text-[17px] font-semibold text-charcoal">{c.code}</p>
              <p className="mt-0.5 text-sm text-ink-muted">
                {c.niche} · {c.city}
              </p>
              <dl className="mt-3.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] font-semibold text-aubergine">
                <div className="flex gap-1">
                  <dt className="sr-only">Followers</dt>
                  <dd>{c.followers} followers</dd>
                </div>
                <div className="flex gap-1">
                  <dt className="sr-only">Engagement</dt>
                  <dd>{c.engagement} eng.</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-[13px] text-ink-body">Sample profiles shown.</p>
      </Container>
    </section>
  );
}
