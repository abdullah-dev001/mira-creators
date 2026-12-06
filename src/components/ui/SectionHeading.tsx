import type { ReactNode } from "react";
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
      <p className="text-sm font-semibold text-plum">{eyebrow}</p>
      <h2
        id={id}
        className={cn(
          "mt-2.5 max-w-[720px] text-[34px] leading-[1.1] text-aubergine sm:text-h1",
          titleClassName,
        )}
      >
        {title}
      </h2>
      {lead && <p className="mt-5 max-w-[620px] text-[17px] leading-[1.6] text-ink-body">{lead}</p>}
    </div>
  );
}
