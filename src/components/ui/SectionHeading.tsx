import type { ReactNode } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/cn";

type Props = {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
  id?: string;
  className?: string;
  titleClassName?: string;
};

export function SectionHeading({ eyebrow, title, lead, id, className, titleClassName }: Props) {
  return (
    <div className={className}>
      <Reveal as="p" className="text-sm font-semibold text-plum">
        {eyebrow}
      </Reveal>
      <Reveal
        as="h2"
        delay={60}
        id={id}
        className={cn(
          "mt-2.5 max-w-[720px] text-[34px] leading-[1.1] text-aubergine sm:text-h1",
          titleClassName,
        )}
      >
        {title}
      </Reveal>
      {lead && (
        <Reveal
          as="p"
          delay={140}
          className="mt-5 max-w-[620px] text-[17px] leading-[1.6] text-ink-body"
        >
          {lead}
        </Reveal>
      )}
    </div>
  );
}
