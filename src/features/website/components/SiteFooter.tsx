import { Logo } from "@/components/brand/Logo";
import { Container } from "@/components/ui/Container";
import { SmartLink } from "@/components/ui/SmartLink";
import { CORE_SERVICES, MORE_SERVICES } from "../content";
import { CONTACT_EMAIL, GENERAL_WHATSAPP_URL, INSTAGRAM_URL, MAILTO_URL } from "@/lib/constants";

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

const COLUMNS = [
  {
    title: "Services",
    links: [...CORE_SERVICES, ...MORE_SERVICES].map((s) => ({
      label: s.title,
      href: `/services/${s.slug}`,
    })),
  },
  {
    title: "Company",
    links: [
      { label: "How it works", href: "/#how" },
      { label: "For creators", href: "/#creators" },
      { label: "Dashboard", href: "/#platform" },
      { label: "Log in", href: "/login" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: CONTACT_EMAIL, href: MAILTO_URL },
      { label: "WhatsApp", href: GENERAL_WHATSAPP_URL, ...external },
      { label: "Instagram", href: INSTAGRAM_URL, ...external },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="on-dark bg-footer text-cream/80">
      <Container className="flex flex-wrap justify-between gap-10 py-10 sm:py-12">
        <div>
          <Logo tone="cream" className="-m-[6px] w-[80px]" />
          <p className="mt-4 max-w-[280px] text-sm leading-normal">
            Creator marketing for fashion and skincare brands. Lahore, Pakistan.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-14 gap-y-8 text-sm">
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="flex flex-col">
              <p className="mb-1 font-semibold text-cream">{col.title}</p>
              {col.links.map(({ label, ...link }) => (
                <SmartLink
                  key={label}
                  {...link}
                  className="flex min-h-11 items-center transition-colors duration-200 hover:text-cream"
                >
                  {label}
                </SmartLink>
              ))}
            </nav>
          ))}
        </div>
      </Container>
      <Container className="border-t border-cream/10 py-5 text-[13px]">
        <p>© 2026 Mira Creators</p>
      </Container>
    </footer>
  );
}
