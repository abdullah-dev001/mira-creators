import { useEffect, useId, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import { cn } from "@/lib/cn";
import { NAV_LINKS } from "../content";

const bar =
  "absolute top-1.5 left-0 h-0.5 w-5 rounded-full bg-current transition-all duration-250 ease-out motion-reduce:transition-none";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 860px)");
    const onResize = () => desktop.matches && setOpen(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // lock page scroll while the menu is open
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    desktop.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      desktop.removeEventListener("change", onResize);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={rootRef} className="relative min-[860px]:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex size-11 items-center justify-center rounded-lg border border-line bg-white text-aubergine"
      >
        <span aria-hidden className="relative block h-3.5 w-5">
          <span className={cn(bar, open ? "rotate-45" : "top-0")} />
          <span className={cn(bar, open && "opacity-0")} />
          <span className={cn(bar, open ? "-rotate-45" : "top-3")} />
        </span>
      </button>
      <nav
        id={panelId}
        aria-label="Mobile"
        inert={!open}
        className={cn(
          "absolute top-[52px] right-0 z-20 flex w-[248px] flex-col rounded-xl border border-line bg-white p-2.5 shadow-pop transition-[opacity,translate,visibility] duration-250 ease-out motion-reduce:transition-none",
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0",
        )}
      >
        {NAV_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={close}
            className="flex min-h-11 items-center rounded-md px-3.5 text-base font-medium text-aubergine transition-colors duration-200 hover:bg-blush/40"
          >
            {link.label}
          </a>
        ))}
        <a
          href="/login"
          onClick={close}
          className="flex min-h-11 items-center rounded-md px-3.5 text-base font-medium text-aubergine transition-colors duration-200 hover:bg-blush/40"
        >
          Log in
        </a>
        <a
          href="/creators/apply"
          onClick={close}
          className={buttonClasses({ variant: "secondary", className: "mt-1.5" })}
        >
          Join as a creator
        </a>
        <a
          href="/brief"
          onClick={close}
          className={buttonClasses({ variant: "primary", className: "mt-2" })}
        >
          Start a campaign
        </a>
      </nav>
    </div>
  );
}
