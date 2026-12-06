import { Logo } from "@/components/brand/Logo";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SmartLink } from "@/components/ui/SmartLink";
import { BRAND_WHATSAPP_URL, CREATOR_WHATSAPP_URL } from "@/lib/constants";
import { NAV_LINKS } from "../content";
import { MobileMenu } from "./MobileMenu";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-cream">
      <Container className="flex items-center justify-between gap-4 py-3.5 sm:py-[18px]">
        <SmartLink
          href="/"
          aria-label="Mira Creators home"
          className="flex min-h-11 shrink-0 items-center"
        >
          <Logo className="-m-[7px] w-[88px]" />
        </SmartLink>
        <nav aria-label="Main" className="hidden gap-7 text-[15px] font-medium min-[860px]:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center text-aubergine hover:text-charcoal"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          <ButtonLink
            href={CREATOR_WHATSAPP_URL}
            variant="secondary"
            size="sm"
            className="hidden lg:inline-flex"
          >
            Join as a creator
          </ButtonLink>
          <ButtonLink href={BRAND_WHATSAPP_URL} size="sm" className="hidden sm:inline-flex">
            Start a campaign
          </ButtonLink>
          <MobileMenu />
        </div>
      </Container>
    </header>
  );
}
