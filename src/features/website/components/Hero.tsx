import { ButtonLink } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { BRAND_WHATSAPP_URL } from "@/lib/constants";
import { CampaignPreview } from "./CampaignPreview";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="flex min-h-[calc(100svh-73px)] items-center sm:min-h-[calc(100svh-81px)]">
      <Container className="grid w-full items-center gap-10 py-12 sm:py-20 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0">
          <Reveal className="w-fit">
            <Chip>Lawn, pret &amp; skincare brands in Pakistan</Chip>
          </Reveal>
          <Reveal
            as="h1"
            delay={80}
            id="hero-title"
            className="mt-5 text-[44px] leading-[1.04] tracking-display text-aubergine sm:text-display"
          >
            Creators that sell your next collection.
          </Reveal>
          <Reveal
            as="p"
            delay={160}
            className="mt-6 max-w-[540px] text-[17px] leading-[1.55] text-ink-body sm:text-[19px]"
          >
            Mira Creators runs influencer campaigns, UGC ads and social media for fashion and
            skincare brands, and shows every post, report and invoice on one dashboard.
          </Reveal>
          <Reveal delay={240} className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={BRAND_WHATSAPP_URL} size="lg" className="flex-1 sm:flex-none">
              Start a campaign
            </ButtonLink>
            <ButtonLink
              href="#creators"
              variant="secondary"
              size="lg"
              className="flex-1 sm:flex-none"
            >
              I'm a creator
            </ButtonLink>
          </Reveal>
        </div>
        <Reveal delay={200} className="min-w-0">
          <CampaignPreview />
        </Reveal>
      </Container>
    </section>
  );
}
