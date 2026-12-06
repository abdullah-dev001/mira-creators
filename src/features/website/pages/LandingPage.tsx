import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { BrandShowcase } from "../components/BrandShowcase";
import { Creators } from "../components/Creators";
import { CtaBand } from "../components/CtaBand";
import { Hero } from "../components/Hero";
import { HowItWorks } from "../components/HowItWorks";
import { Platform } from "../components/Platform";
import { Services } from "../components/Services";
import { WhyMira } from "../components/WhyMira";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE } from "../seo";

export default function LandingPage() {
  useDocumentMeta(DEFAULT_TITLE, DEFAULT_DESCRIPTION);
  return (
    <>
      <Hero />
      <BrandShowcase />
      <Services />
      <HowItWorks />
      <Creators />
      <Platform />
      <WhyMira />
      <CtaBand />
    </>
  );
}
