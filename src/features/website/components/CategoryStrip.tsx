import { Container } from "@/components/ui/Container";
import { CATEGORIES } from "../content";

export function CategoryStrip() {
  return (
    <section aria-label="Categories we work with" className="border-y border-line bg-white">
      <Container className="flex flex-col gap-4 py-8 sm:py-9 lg:flex-row lg:items-center lg:gap-7">
        <p className="shrink-0 text-sm font-semibold text-ink-muted">Built for</p>
        <ul className="grid flex-1 grid-cols-3 gap-2.5 sm:grid-cols-6 sm:gap-3">
          {CATEGORIES.map((c) => (
            <li
              key={c}
              className="flex h-[52px] items-center justify-center rounded-md border border-line bg-cream font-serif text-lg font-semibold tracking-heading text-aubergine"
            >
              {c}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
