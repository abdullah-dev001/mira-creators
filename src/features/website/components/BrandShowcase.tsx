import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { brands } from "../showcase";
import { CategoryStrip } from "./CategoryStrip";

/** Logo strip of brands we work with; falls back to the category strip until `brands` has entries. */
export function BrandShowcase() {
  if (brands.length === 0) return <CategoryStrip />;
  return (
    <section aria-label="Brands we work with" className="border-y border-line bg-white">
      <Container className="flex flex-col gap-4 py-8 sm:py-9 lg:flex-row lg:items-center lg:gap-7">
        <Reveal as="p" className="shrink-0 text-sm font-semibold text-ink-muted">
          Brands we work with
        </Reveal>
        <ul className="grid flex-1 grid-cols-2 items-center gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {brands.map((b, i) => (
            <Reveal
              as="li"
              key={b.name}
              delay={i * 60}
              className="flex h-14 items-center justify-center"
            >
              <img
                src={b.logo}
                alt={b.name}
                loading="lazy"
                className="max-h-10 w-auto max-w-full object-contain opacity-70 grayscale transition duration-300 ease-out hover:opacity-100 hover:grayscale-0"
              />
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
