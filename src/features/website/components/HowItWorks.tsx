import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { STEPS } from "../content";

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" id="how">
      <Container className="py-14 sm:py-20">
        <SectionHeading
          id="how-title"
          eyebrow="How a campaign runs"
          title="Brief to report in four steps."
        />
        <ol className="mt-11 grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-5 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <Reveal
              as="li"
              key={step.title}
              delay={i * 80}
              className="border-t-2 border-aubergine pt-5"
            >
              <span
                aria-hidden
                className="font-serif text-[32px] font-medium tracking-heading text-plum/70 sm:text-[40px]"
              >
                {String(i + 1).padStart(2, "0")}
              </span>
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
