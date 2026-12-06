import type { RouteObject } from "react-router";
import { SiteLayout } from "@/features/website/components/SiteLayout";
import LandingPage from "@/features/website/pages/LandingPage";
import { NotFound } from "@/features/website/pages/NotFound";

/** Service pages are lazy: they load (and prerender) as their own chunk. */
export const routes: RouteObject[] = [
  {
    Component: SiteLayout,
    children: [
      { index: true, Component: LandingPage },
      { path: "services/:slug", lazy: () => import("@/features/website/pages/ServicePage") },
      { path: "*", Component: NotFound },
    ],
  },
];
