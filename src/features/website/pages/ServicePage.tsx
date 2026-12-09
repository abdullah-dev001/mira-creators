import { ArrowRight, Check } from "lucide-react";
import { useParams } from "react-router";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SmartLink } from "@/components/ui/SmartLink";
import { serviceWhatsappUrl } from "@/lib/constants";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { CtaBand } from "../components/CtaBand";
import { CORE_SERVICES, findService, type Service } from "../content";
import { pageMeta } from "../prerender-meta";
import { SERVICE_PAGES, type ServicePageContent } from "../services-content";
import { NotFound } from "./NotFound";

function Breadcrumb({ title }: { title: string }) {
  return (
    <Reveal as="nav" aria-label="Breadcrumb" className="text-sm text-ink-muted">
      <ol className="flex flex-wrap items-center gap-2">
        <li>
          <SmartLink href="/" className="hover:text-aubergine">
            Home
          </SmartLink>
        </li>
        <li aria-hidden>/</li>
        <li>
          <a href="/#services" className="hover:text-aubergine">
            Services
          </a>
        </li>
        <li aria-hidden>/</li>
        <li aria-current="page" className="font-medium text-aubergine">
          {title}
        </li>
      </ol>
    </Reveal>
  );
}

function Hero({ service, page }: { service: Service; page: ServicePageContent }) {
  const Icon = service.icon;
  const isCore = CORE_SERVICES.some((s) => s.slug === service.slug);
  return (
    <section aria-labelledby="service-title">
      <Container className="pt-8 pb-14 sm:pt-10 sm:pb-[72px]">
        <Breadcrumb title={service.title} />
        <div className="mt-8 grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <Reveal delay={60}>
              <span className="inline-flex rounded-full bg-blush px-3.5 py-[7px] text-[13px] font-semibold text-aubergine">
                {isCore ? "Core service" : "Also available for our brands"}
              </span>
            </Reveal>
            <Reveal
              as="h1"
              delay={120}
              id="service-title"
              className="mt-5 text-[40px] leading-[1.05] tracking-display text-aubergine sm:text-[60px]"
            >
              {service.title}
            </Reveal>
            <Reveal
              as="p"
              delay={180}
              className="mt-6 max-w-[560px] text-[17px] leading-[1.55] text-ink-body sm:text-[19px]"
            >
              {page.lead}
            </Reveal>
            <Reveal delay={240} className="mt-8 flex flex-wrap gap-3">
              {/* The brief makes a lead row (D-29); WhatsApp stays as the fallback. */}
              <ButtonLink
                href={`/brief?service=${service.slug}`}
                size="lg"
                className="flex-1 sm:flex-none"
              >
                Send a brief
              </ButtonLink>
              <ButtonLink
                href={serviceWhatsappUrl(service.title)}
                variant="secondary"
                size="lg"
                className="flex-1 sm:flex-none"
              >
                Start on WhatsApp
              </ButtonLink>
            </Reveal>
          </div>
          <Reveal delay={200} className="min-w-0">
            <div className="rounded-2xl border border-aubergine bg-charcoal p-5 text-cream shadow-pop sm:p-6">
              <Icon size={34} strokeWidth={1.6} aria-hidden className="text-blush" />
              <dl className="mt-5 divide-y divide-cream/10">
                {page.facts.map(([label, value]) => (
                  <div key={label} className="py-3.5 first:pt-0 last:pb-0">
                    <dt className="text-xs text-cream/70">{label}</dt>
                    <dd className="mt-1 text-[15px] font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}

function Handle({ page }: { page: ServicePageContent }) {
  return (
    <section aria-labelledby="handle-title">
      <Container className="pb-14 sm:pb-20">
        <SectionHeading id="handle-title" eyebrow="Included" title="What we handle for you" />
        <ul className="mt-11 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {page.handle.map((item, i) => (
            <Reveal as="li" key={item.title} delay={(i % 3) * 70}>
              <Card className="h-full p-5 sm:p-6">
                <h3 className="font-sans text-[17px] font-semibold tracking-body text-aubergine">
                  {item.title}
                </h3>
                <p className="mt-2 text-[15px] leading-[1.55] text-ink-body">{item.text}</p>
              </Card>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Process({ page }: { page: ServicePageContent }) {
  return (
    <section id="process" aria-labelledby="process-title" className="border-y border-line bg-white">
      <Container className="py-14 sm:py-20">
        <SectionHeading id="process-title" eyebrow="The process" title={page.processTitle} />
        <ol className="mt-11 grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {page.process.map((step, i) => (
            <Reveal
              as="li"
              key={step.title}
              delay={i * 80}
              className="border-t-2 border-aubergine pt-5"
            >
              <p className="text-xs font-bold tracking-label text-plum uppercase">{step.when}</p>
              <h3 className="mt-2.5 mb-1.5 font-sans text-[19px] font-semibold tracking-body text-charcoal">
                {step.title}
              </h3>
              <p className="text-[15px] leading-[1.55] text-ink-body">{step.text}</p>
            </Reveal>
          ))}
        </ol>
      </Container>
    </section>
  );
}

function ForWho({ page }: { page: ServicePageContent }) {
  return (
    <section aria-labelledby="forwho-title">
      <Container className="grid gap-12 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div>
          <Reveal as="h2" id="forwho-title" className="text-h2 text-aubergine">
            {page.forWhoTitle}
          </Reveal>
          <ul className="mt-7 space-y-3">
            {page.forWho.map((item, i) => (
              <Reveal as="li" key={item.title} delay={i * 70}>
                <Card className="p-5">
                  <h3 className="font-sans text-[17px] font-semibold tracking-body text-aubergine">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[15px] leading-[1.55] text-ink-body">{item.text}</p>
                </Card>
              </Reveal>
            ))}
          </ul>
        </div>
        <div>
          <Reveal as="h2" className="text-h2 text-aubergine">
            {page.deliverablesTitle}
          </Reveal>
          <ul className="mt-7 flex flex-wrap gap-2.5">
            {page.deliverables.map((d, i) => (
              <Reveal
                as="li"
                key={d}
                delay={i * 40}
                className="rounded-full border border-line bg-white px-4 py-2.5 text-[15px] font-medium text-aubergine transition-colors duration-200 hover:bg-blush"
              >
                {d}
              </Reveal>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

function Niche({ page }: { page: ServicePageContent }) {
  return (
    <section aria-labelledby="niche-title" className="bg-blush">
      <Container className="py-14 sm:py-[88px]">
        <SectionHeading
          id="niche-title"
          eyebrow="Our focus"
          title="Built for lawn and skincare"
          className="max-w-[640px]"
        />
        <ul className="mt-11 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {page.niche.map((item, i) => (
            <Reveal
              as="li"
              key={item.title}
              delay={i * 70}
              className="hover-lift rounded-[18px] border border-transparent bg-cream p-5 sm:p-[22px]"
            >
              <h3 className="text-2xl leading-tight text-aubergine">{item.title}</h3>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-body">{item.text}</p>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function Report({ page }: { page: ServicePageContent }) {
  return (
    <section aria-labelledby="report-title">
      <Container className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
        <SectionHeading
          id="report-title"
          eyebrow="Results"
          title={page.reportTitle}
          lead={page.reportIntro}
        />
        <ul className="grid gap-3 sm:grid-cols-2">
          {page.report.map((r, i) => (
            <Reveal
              as="li"
              key={r}
              delay={(i % 2) * 70 + Math.floor(i / 2) * 50}
              className="hover-lift flex items-center gap-3 rounded-xl border border-line bg-white p-4 text-[15px] font-medium text-charcoal"
            >
              <Check size={18} aria-hidden className="shrink-0 text-plum" />
              {r}
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}

function PairsWith({ page }: { page: ServicePageContent }) {
  return (
    <section aria-labelledby="pairs-title" className="border-t border-line bg-white">
      <Container className="py-14 sm:py-[72px]">
        <Reveal as="h2" id="pairs-title" className="text-sm font-semibold text-plum">
          Pairs well with
        </Reveal>
        <ul className="mt-5 grid gap-3.5 sm:grid-cols-3">
          {page.pairsWith.map((slug, i) => {
            const other = findService(slug)!;
            return (
              <Reveal
                as="li"
                key={slug}
                delay={i * 70}
                className="hover-lift rounded-xl border border-line bg-cream"
              >
                <SmartLink
                  href={`/services/${slug}`}
                  className="group flex min-h-16 items-center justify-between gap-3 rounded-xl p-5 text-[17px] font-semibold text-aubergine"
                >
                  {other.title}
                  <ArrowRight
                    size={18}
                    aria-hidden
                    className="shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                  />
                </SmartLink>
              </Reveal>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

export function Component() {
  const { slug } = useParams();
  const service = findService(slug);
  const meta = pageMeta(`/services/${slug}`);
  useDocumentMeta(meta.title, meta.description);
  if (!service) return <NotFound />;
  const page = SERVICE_PAGES[service.slug];

  return (
    <>
      <Hero service={service} page={page} />
      <Handle page={page} />
      <Process page={page} />
      <ForWho page={page} />
      <Niche page={page} />
      <Report page={page} />
      <PairsWith page={page} />
      <CtaBand
        title={page.ctaTitle}
        primaryLabel="Send a brief"
        primaryUrl={`/brief?service=${service.slug}`}
      />
    </>
  );
}
