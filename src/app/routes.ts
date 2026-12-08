import type { RouteObject } from "react-router";
import { SiteLayout } from "@/features/website/components/SiteLayout";
import LandingPage from "@/features/website/pages/LandingPage";
import { NotFound } from "@/features/website/pages/NotFound";

/** Service pages are lazy: they load (and prerender) as their own chunk. */
export const routes: RouteObject[] = [
  // Logged-in area: lazy and client-only, so none of it ships in the website bundle.
  {
    lazy: () => import("@/app/AppRoot"),
    children: [
      { path: "login", lazy: () => import("@/app/ComingSoon") },
      { path: "app/*", lazy: () => import("@/app/ComingSoon") },
      // Component gallery: dev server only, removed from production builds.
      ...(import.meta.env.DEV
        ? [{ path: "dev/ui", lazy: () => import("@/features/dev/UiPage") }]
        : []),
    ],
  },
  {
    Component: SiteLayout,
    children: [
      { index: true, Component: LandingPage },
      { path: "services/:slug", lazy: () => import("@/features/website/pages/ServicePage") },
      { path: "*", Component: NotFound },
    ],
  },
];
