import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { cn } from "@/lib/cn";
import { CREATOR_WHATSAPP_URL } from "@/lib/constants";
import { SAMPLE_CREATORS, type CreatorPlatform } from "../content";
import { PLATFORM_LABEL, PlatformLogo } from "./PlatformLogo";

const platformStyles: Record<CreatorPlatform, { tint: string; logo: string }> = {
  instagram: {
    tint: "bg-linear-to-br from-platform-instagram/15 to-platform-instagram-alt/15",
    logo: "text-platform-instagram",
  },
  tiktok: {
    tint: "bg-linear-to-br from-platform-tiktok-cyan/20 to-platform-tiktok/10",
    logo: "text-platform-tiktok",
  },
  youtube: {
    tint: "bg-linear-to-br from-platform-youtube/15 to-platform-youtube/[0.03]",
    logo: "text-platform-youtube",
  },
};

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
          <Reveal delay={200}>
            <ButtonLink href={CREATOR_WHATSAPP_URL}>Join as a creator</ButtonLink>
          </Reveal>
        </div>
        <ul className="mt-11 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {SAMPLE_CREATORS.map((c, i) => {
            const style = platformStyles[c.platform];
            return (
              <Reveal
                as="li"
                key={c.code}
                delay={i * 70}
                className={cn(
                  "hover-lift relative overflow-hidden rounded-[18px] border border-transparent bg-cream p-4 sm:p-[22px]",
                  style.tint,
                )}
              >
                <PlatformLogo
                  platform={c.platform}
                  className={cn(
                    "pointer-events-none absolute -right-5 -bottom-5 size-28 opacity-[0.13] sm:size-32",
                    style.logo,
                  )}
                />
                <div className="relative flex size-14 items-center justify-center rounded-full bg-aubergine font-serif text-[22px] font-semibold text-blush">
                  {c.code.slice(0, 2)}
                </div>
                <p className="relative mt-4 text-[17px] font-semibold text-charcoal">{c.code}</p>
                <p className="relative mt-0.5 text-sm text-ink-muted">
                  {c.niche} · {c.city}
                </p>
                <dl className="relative mt-3.5 space-y-0.5 text-[13px] font-semibold text-aubergine">
                  <div className="flex gap-1">
                    <dt className="sr-only">Platform and followers</dt>
                    <dd>
                      {PLATFORM_LABEL[c.platform]} · {c.followers}
                    </dd>
                  </div>
                  <div className="flex gap-1">
                    <dt className="sr-only">Engagement</dt>
                    <dd>{c.engagement} eng.</dd>
                  </div>
                </dl>
              </Reveal>
            );
          })}
        </ul>
        <Reveal as="p" className="mt-5 text-[13px] text-ink-body">
          Sample profiles shown.
        </Reveal>
      </Container>
    </section>
  );
}
