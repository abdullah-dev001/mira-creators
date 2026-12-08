import type { RouteObject } from "react-router";
import { SiteLayout } from "@/features/website/components/SiteLayout";
import LandingPage from "@/features/website/pages/LandingPage";
import { NotFound } from "@/features/website/pages/NotFound";

const guard = (name: keyof typeof import("@/app/guards")) => async () => ({
  Component: (await import("@/app/guards"))[name],
});
const roleHome = () => import("@/features/auth/pages/RoleHomePage");

/** Service pages are lazy: they load (and prerender) as their own chunk. */
export const routes: RouteObject[] = [
  // Auth pages and logged-in area: lazy and client-only, so none of it ships in the website bundle.
  {
    lazy: () => import("@/app/AppRoot"),
    children: [
      {
        lazy: guard("RedirectIfAuthed"),
        children: [
          { path: "login", lazy: () => import("@/features/auth/pages/LoginPage") },
          { path: "signup", lazy: () => import("@/features/auth/pages/SignupPage") },
        ],
      },
      {
        path: "forgot-password",
        lazy: () => import("@/features/auth/pages/ForgotPasswordPage"),
      },
      {
        lazy: guard("RequireAuth"),
        children: [
          { path: "pending", lazy: () => import("@/features/auth/pages/PendingPage") },
          {
            path: "change-password",
            lazy: () => import("@/features/auth/pages/ChangePasswordPage"),
          },
          {
            path: "app",
            lazy: guard("RequireActive"),
            children: [
              {
                lazy: () => import("@/app/ThemedLayout"),
                children: [
                  { index: true, lazy: guard("HomeRedirect") },
                  {
                    lazy: guard("RequireAdmin"),
                    children: [{ path: "admin", lazy: roleHome }],
                  },
                  {
                    lazy: guard("RequireBrand"),
                    children: [{ path: "brand", lazy: roleHome }],
                  },
                  {
                    lazy: guard("RequireCreator"),
                    children: [{ path: "creator", lazy: roleHome }],
                  },
                  { path: "*", lazy: guard("HomeRedirect") },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  // Component gallery: dev server only, removed from production builds.
  ...(import.meta.env.DEV
    ? [
        {
          lazy: () => import("@/app/ThemedLayout"),
          children: [{ path: "dev/ui", lazy: () => import("@/features/dev/UiPage") }],
        },
      ]
    : []),
  {
    Component: SiteLayout,
    children: [
      { index: true, Component: LandingPage },
      { path: "services/:slug", lazy: () => import("@/features/website/pages/ServicePage") },
      { path: "*", Component: NotFound },
    ],
  },
];
