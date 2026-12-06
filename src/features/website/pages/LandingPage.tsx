import { CategoryStrip } from "../components/CategoryStrip";
import { Creators } from "../components/Creators";
import { CtaBand } from "../components/CtaBand";
import { Hero } from "../components/Hero";
import { HowItWorks } from "../components/HowItWorks";
import { Platform } from "../components/Platform";
import { Services } from "../components/Services";
import { SiteFooter } from "../components/SiteFooter";
import { SiteHeader } from "../components/SiteHeader";
import { WhyMira } from "../components/WhyMira";

export default function LandingPage() {
  return (
    <div className="min-w-[320px] overflow-x-clip bg-cream text-charcoal">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-aubergine px-4 py-3 text-cream focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <CategoryStrip />
        <Services />
        <HowItWorks />
        <Creators />
        <Platform />
        <WhyMira />
        <CtaBand />
      </main>
      <SiteFooter />
    </div>
  );
}
