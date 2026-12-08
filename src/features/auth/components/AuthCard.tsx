import type { ReactNode } from "react";
import { Link } from "react-router";
import { Logo } from "@/components/brand/Logo";

type Props = { title: string; intro?: ReactNode; children?: ReactNode; footer?: ReactNode };

/** Website look: cream page, logo on top, one centred card. */
export function AuthCard({ title, intro, children, footer }: Props) {
  return (
    // Pinned to light: /app paths pre-set the dark theme before redirecting here.
    <main
      data-theme="light"
      className="flex min-h-dvh flex-col items-center justify-center bg-cream px-4 py-10 text-charcoal"
    >
      <Link to="/" className="mb-7">
        <Logo className="w-36" />
      </Link>
      <div className="w-full max-w-[420px] rounded-2xl border border-line bg-white p-6 sm:p-8">
        <h1 className="text-h3 text-aubergine">{title}</h1>
        {intro && <p className="mt-2 text-[15px] text-ink-muted">{intro}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
      {footer && <p className="mt-5 text-center text-[15px] text-ink-muted">{footer}</p>}
    </main>
  );
}

export const authLinkClasses =
  "font-semibold text-plum underline underline-offset-2 hover:text-aubergine";
