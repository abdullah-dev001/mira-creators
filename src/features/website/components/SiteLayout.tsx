import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/** Scroll to the top when moving between pages (not on first load, not for #hash links). */
function ScrollToTop() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export function SiteLayout() {
  return (
    <div className="min-w-[320px] overflow-x-clip bg-cream text-charcoal">
      <ScrollToTop />
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-aubergine px-4 py-3 text-cream focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
