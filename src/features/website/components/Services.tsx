import { ArrowRight, Check } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SmartLink } from "@/components/ui/SmartLink";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/cn";
import { CORE_SERVICES, MORE_SERVICES, type Service } from "../content";

const coreStyles = [
  {
    card: "bg-aubergine text-cream",
    title: "text-cream",
    body: "text-cream/85",
    icon: "text-blush",
  },
  {
    card: "border border-line bg-white",
    title: "text-aubergine",
    body: "text-ink-body",
    icon: "text-aubergine",
  },
  { card: "bg-blush", title: "text-aubergine", body: "text-ink-body", icon: "text-aubergine" },
];

function CoreCard({ service, index }: { service: Service; index: number }) {
  const s = coreStyles[index];
  const Icon = service.icon;
  return (
    <Reveal
      as="li"
      delay={index * 80}
      className={cn(
        "hover-lift relative flex flex-col gap-3.5 rounded-2xl p-[26px] sm:p-8",
        s.card,
      )}
    >
      <Icon size={34} strokeWidth={1.6} aria-hidden className={s.icon} />
      <h3 className={cn("mt-2 text-[26px] leading-[1.15] sm:text-[30px]", s.title)}>
        {service.title}
      </h3>
      <p className={cn("text-base leading-[1.55]", s.body)}>{service.description}</p>
      <ul className={cn("mt-auto space-y-2 pt-3 text-[15px] font-medium", s.title)}>
        {service.bullets.map((b) => (
          <li key={b} className="flex gap-2.5">
            <Check size={18} aria-hidden className={cn("mt-0.5 shrink-0", s.icon)} />
            {b}
          </li>
        ))}
      </ul>
      <SmartLink
        href={`/services/${service.slug}`}
        className={cn(
          "group mt-2 inline-flex items-center gap-1.5 text-[15px] font-semibold after:absolute after:inset-0 after:rounded-2xl after:content-['']",
          s.title,
        )}
      >
        Learn more<span className="sr-only"> about {service.title}</span>
        <ArrowRight
          size={16}
          aria-hidden
          className="transition-transform duration-200 group-hover:translate-x-1"
        />
      </SmartLink>
    </Reveal>
  );
}

function MoreCard({ service, index }: { service: Service; index: number }) {
  const Icon = service.icon;
  return (
    <Reveal
      as="li"
      delay={index * 70}
      className="hover-lift relative flex flex-col gap-1.5 rounded-xl border border-line bg-white p-[22px]"
    >
      <Icon size={22} strokeWidth={1.7} aria-hidden className="mb-2 text-plum" />
      <h4 className="text-[17px] font-semibold text-aubergine">
        <SmartLink
          href={`/services/${service.slug}`}
          className="after:absolute after:inset-0 after:rounded-xl after:content-['']"
        >
          {service.title}
        </SmartLink>
      </h4>
      <p className="text-sm leading-normal text-ink-muted">{service.description}</p>
      <ul className="mt-2 space-y-1 text-sm text-ink-body">
        {service.bullets.map((b) => (
          <li key={b} className="flex gap-2">
            <span aria-hidden className="mt-[9px] size-1 shrink-0 rounded-full bg-plum" />
            {b}
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

export function Services() {
  return (
    <section aria-labelledby="services-title" id="services">
      <Container className="pt-14 pb-10 sm:pt-24">
        <SectionHeading
          id="services-title"
          eyebrow="What we do"
          title="Three services that grow your brand, start to finish."
        />
        <ul className="mt-11 grid gap-5 md:grid-cols-[repeat(auto-fit,minmax(300px,1fr))]">
          {CORE_SERVICES.map((service, i) => (
            <CoreCard key={service.title} service={service} index={i} />
          ))}
        </ul>
        <Reveal
          as="h3"
          className="mt-14 font-sans text-sm font-semibold tracking-body text-ink-muted"
        >
          Also available for our brands
        </Reveal>
        <ul className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {MORE_SERVICES.map((service, i) => (
            <MoreCard key={service.title} service={service} index={i} />
          ))}
        </ul>
      </Container>
    </section>
  );
}
