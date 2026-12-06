import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { CATEGORIES } from "../content";

export function CategoryStrip() {
  return (
    <section aria-label="Categories we work with" className="border-y border-line bg-white">
      <Container className="flex flex-col gap-4 py-8 sm:py-9 lg:flex-row lg:items-center lg:gap-7">
        <Reveal as="p" className="shrink-0 text-sm font-semibold text-ink-muted">
          Built for
        </Reveal>
        <ul className="grid flex-1 grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-3">
          {CATEGORIES.map((c, i) => (
            <Reveal
              as="li"
              key={c}
              delay={i * 60}
              className="hover-lift flex h-[52px] items-center justify-center rounded-md border border-line bg-cream font-serif text-lg font-semibold tracking-heading text-aubergine"
            >
              {c}
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
