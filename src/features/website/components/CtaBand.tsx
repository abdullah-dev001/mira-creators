import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { Container } from "@/components/ui/Container";
import {
  BRAND_WHATSAPP_URL,
  CONTACT_EMAIL,
  GENERAL_WHATSAPP_URL,
  MAILTO_URL,
} from "@/lib/constants";

type Props = { title?: string; primaryLabel?: string; primaryUrl?: string };

export function CtaBand({
  title = "Planning your Eid or lawn launch?",
  primaryLabel = "Start a campaign",
  primaryUrl = BRAND_WHATSAPP_URL,
}: Props) {
  return (
    <section
      aria-labelledby="contact-title"
      id="contact"
      className="on-dark bg-aubergine text-cream"
    >
      <Container className="flex flex-wrap items-center justify-between gap-8 py-14 sm:py-[88px]">
        <div className="max-w-[640px]">
          <Reveal
            as="h2"
            id="contact-title"
            className="text-[34px] leading-[1.08] tracking-display sm:text-[52px] sm:leading-[1.05]"
          >
            {title}
          </Reveal>
          <Reveal as="p" delay={100} className="mt-4 text-[17px] leading-[1.6] text-cream/85">
            Send us your brief on WhatsApp. We reply with a creator plan and a clear proposal. Or
            email{" "}
            <a href={MAILTO_URL} className="font-semibold text-blush underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
            .
          </Reveal>
        </div>
        <Reveal delay={180} className="flex w-full flex-wrap gap-3 sm:w-auto">
          <ButtonLink href={primaryUrl} variant="blush" size="lg" className="flex-1 sm:flex-none">
            {primaryLabel}
          </ButtonLink>
          <ButtonLink
            href={GENERAL_WHATSAPP_URL}
            variant="outline-blush"
            size="lg"
            className="flex-1 sm:flex-none"
          >
            WhatsApp us
          </ButtonLink>
        </Reveal>
      </Container>
    </section>
  );
}
