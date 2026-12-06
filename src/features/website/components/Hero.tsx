import { ButtonLink } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Container } from "@/components/ui/Container";
import { BRAND_WHATSAPP_URL } from "@/lib/constants";
import { CampaignPreview } from "./CampaignPreview";

export function Hero() {
  return (
    <section aria-labelledby="hero-title">
      <Container className="grid items-center gap-10 pt-9 pb-14 sm:pt-[88px] sm:pb-[72px] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
        <div className="min-w-0">
          <Chip>Lawn, pret &amp; skincare brands in Pakistan</Chip>
          <h1
            id="hero-title"
            className="mt-5 text-[44px] leading-[1.04] tracking-display text-aubergine sm:text-display"
          >
            Creators that sell your next collection.
          </h1>
          <p className="mt-6 max-w-[540px] text-[17px] leading-[1.55] text-ink-body sm:text-[19px]">
            Mira Creators runs influencer campaigns, UGC ads and social media for fashion and
            skincare brands, and shows every post, report and invoice on one dashboard.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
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
          </div>
        </div>
        <div className="min-w-0">
          <CampaignPreview />
        </div>
      </Container>
    </section>
  );
}
