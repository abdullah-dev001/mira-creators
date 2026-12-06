import { Container } from "@/components/ui/Container";
import { WHY_POINTS } from "../content";

export function WhyMira() {
  return (
    <section aria-labelledby="why-title">
      <Container className="pb-14 sm:pb-24">
        <div className="border-t border-line pt-12">
          <h2 id="why-title" className="text-h2 text-aubergine">
            Why Mira
          </h2>
          <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-7">
            {WHY_POINTS.map((p) => (
              <li key={p.title}>
                <h3 className="text-2xl leading-tight text-aubergine">{p.title}</h3>
                <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-body">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
