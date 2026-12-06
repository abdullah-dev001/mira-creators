import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { WHY_POINTS } from "../content";

export function WhyMira() {
  return (
    <section aria-labelledby="why-title">
      <Container className="pb-14 sm:pb-24">
        <div className="border-t border-line pt-12">
          <Reveal as="h2" id="why-title" className="text-h2 text-aubergine">
            Why Mira
          </Reveal>
          <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-7">
            {WHY_POINTS.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 70}>
                <h3 className="text-2xl leading-tight text-aubergine">{p.title}</h3>
                <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-body">{p.text}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
