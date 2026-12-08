import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { FieldError } from "@/components/ui/Field";
import { Reveal } from "@/components/ui/Reveal";

type Props = {
  eyebrow: string;
  title: string;
  lead: string;
  steps: string[];
  whatsappUrl: string;
  children: ReactNode;
};

/** Website page with a short intro on the left and the form card on the right (stacked on phones). */
export function FormPage({ eyebrow, title, lead, steps, whatsappUrl, children }: Props) {
  return (
    <section aria-labelledby="form-title">
      <Container className="grid gap-10 pt-8 pb-14 sm:pt-12 sm:pb-[88px] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
        <div className="min-w-0">
          <Reveal className="w-fit">
            <span className="inline-flex rounded-full bg-blush px-3.5 py-[7px] text-[13px] font-semibold text-aubergine">
              {eyebrow}
            </span>
          </Reveal>
          <Reveal
            as="h1"
            delay={80}
            id="form-title"
            className="mt-5 text-[40px] leading-[1.05] tracking-display text-aubergine sm:text-[56px]"
          >
            {title}
          </Reveal>
          <Reveal
            as="p"
            delay={160}
            className="mt-5 max-w-[520px] text-[17px] leading-[1.55] text-ink-body sm:text-[19px]"
          >
            {lead}
          </Reveal>
          <Reveal as="ol" delay={220} className="mt-8 space-y-3.5">
            {steps.map((step, i) => (
              <li key={step} className="flex gap-3.5 text-[15px] leading-[1.5] text-ink-body">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-blush text-[13px] font-semibold text-aubergine">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </Reveal>
          <Reveal as="p" delay={260} className="mt-8 text-[15px] text-ink-body">
            Prefer WhatsApp?{" "}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-aubergine underline underline-offset-4"
            >
              Message us there
            </a>
            .
          </Reveal>
        </div>
        <Reveal delay={200} className="min-w-0">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-pop sm:p-8">{children}</div>
        </Reveal>
      </Container>
    </section>
  );
}

/** Hidden from people and screen readers; bots that fill every field give themselves away. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
      <label>
        Website
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}

export function FormSuccess({
  title,
  body,
  whatsappUrl,
}: {
  title: string;
  body: string;
  whatsappUrl: string;
}) {
  return (
    <div role="status" className="py-4 text-center sm:py-8">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-blush text-aubergine">
        <Check aria-hidden size={28} strokeWidth={2} />
      </span>
      <h2 className="mt-4 text-[28px] leading-[1.15] text-aubergine sm:text-h2">{title}</h2>
      <p className="mx-auto mt-3 max-w-[420px] text-[16px] leading-[1.6] text-ink-body">{body}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <ButtonLink href={whatsappUrl} className="flex-1 sm:flex-none">
          Message us on WhatsApp
        </ButtonLink>
        <ButtonLink href="/" variant="secondary" className="flex-1 sm:flex-none">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}

/** Error under the submit button, with WhatsApp as the way out. */
export function SubmitError({ message, whatsappUrl }: { message?: string; whatsappUrl: string }) {
  if (!message) return null;
  return (
    <FieldError>
      {message}{" "}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold underline underline-offset-4"
      >
        Send it on WhatsApp
      </a>
    </FieldError>
  );
}
