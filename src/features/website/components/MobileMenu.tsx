import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import { BRAND_WHATSAPP_URL, CREATOR_WHATSAPP_URL } from "@/lib/constants";
import { NAV_LINKS } from "../content";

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
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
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
        {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
      </button>
      <nav
        id={panelId}
        aria-label="Mobile"
        hidden={!open}
        className="absolute top-[52px] right-0 z-20 w-[248px] flex-col rounded-xl border border-line bg-white p-2.5 shadow-pop [&:not([hidden])]:flex"
      >
        {NAV_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={close}
            className="flex min-h-11 items-center rounded-md px-3.5 text-base font-medium text-aubergine hover:bg-blush/40"
          >
            {link.label}
          </a>
        ))}
        <a
          href={CREATOR_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
          className={buttonClasses({ variant: "secondary", className: "mt-1.5" })}
        >
          Join as a creator
        </a>
        <a
          href={BRAND_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
          className={buttonClasses({ variant: "primary", className: "mt-2" })}
        >
          Start a campaign
        </a>
      </nav>
    </div>
  );
}
