import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import { SiteLayout } from "@/features/website/components/SiteLayout";
import LandingPage from "@/features/website/pages/LandingPage";
import { NotFound } from "@/features/website/pages/NotFound";

const guard = (name: keyof typeof import("@/app/guards")) => async () => ({
  Component: (await import("@/app/guards"))[name],
});

// One page module per role, so nobody downloads another role's code.
function rolePages(
  load: () => Promise<Record<string, ComponentType>>,
  pages: Record<string, string>,
): RouteObject[] {
  const page = (name: string) => async () => ({ Component: (await load())[name] });
  return [
    ...Object.entries(pages).map(([path, name]) =>
      path ? { path, lazy: page(name) } : { index: true, lazy: page(name) },
    ),
    { path: "*", lazy: () => import("@/components/layout/AppNotFound") },
  ];
}

const adminPages = rolePages(() => import("@/features/admin/pages"), {
  "": "Home",
  inbox: "Inbox",
  "inbox/:threadId": "Inbox",
  announcements: "Announcements",
  "announcements/:id": "AnnouncementDetail",
  projects: "Projects",
  "projects/:id": "ProjectDetail",
  brands: "Brands",
  creators: "Creators",
  social: "Social",
  ugc: "Ugc",
  tech: "Tech",
  reports: "Reports",
  money: "Money",
  settings: "Settings",
  profile: "Profile",
});
const brandPages = rolePages(() => import("@/features/brand/pages"), {
  "": "Home",
  approvals: "Approvals",
  campaigns: "Campaigns",
  "campaigns/:id": "CampaignDetail",
  reports: "Reports",
  "reports/:id": "ReportDetail",
  library: "Library",
  invoices: "Invoices",
  "invoices/:id": "InvoiceDetail",
  services: "Services",
  team: "Team",
  announcements: "Announcements",
  "announcements/:id": "AnnouncementDetail",
  messages: "Messages",
  "messages/:threadId": "Messages",
  profile: "Profile",
});
const creatorPages = rolePages(() => import("@/features/creator/pages"), {
  "": "Home",
  tasks: "Tasks",
  "tasks/:ccId": "TaskDetail",
  invites: "Invites",
  payments: "Payments",
  "media-kit": "MediaKit",
  announcements: "Announcements",
  "announcements/:id": "AnnouncementDetail",
  profile: "Profile",
  messages: "Messages",
  "messages/:threadId": "Messages",
});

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
      // Public media kit: no login, noindex (AppRoot), never the creator code.
      { path: "kit/:token", lazy: () => import("@/features/media-kit/pages/PublicKitPage") },
      {
        path: "forgot-password",
        lazy: () => import("@/features/auth/pages/ForgotPasswordPage"),
      },
      // Opened from the reset email (needs VITE_EMAIL_AUTH_ENABLED, see src/lib/config.ts).
      {
        path: "reset-password",
        lazy: () => import("@/features/auth/pages/ResetPasswordPage"),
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
                    lazy: () => import("@/components/layout/AppShell"),
                    children: [
                      {
                        // Errors here keep the menus on screen.
                        lazy: () => import("@/components/layout/RouteError"),
                        children: [
                          {
                            lazy: guard("RequireAdmin"),
                            children: [{ path: "admin", children: adminPages }],
                          },
                          {
                            lazy: guard("RequireBrand"),
                            children: [{ path: "brand", children: brandPages }],
                          },
                          {
                            lazy: guard("RequireCreator"),
                            children: [{ path: "creator", children: creatorPages }],
                          },
                          { path: "*", lazy: () => import("@/components/layout/AppNotFound") },
                        ],
                      },
                    ],
                  },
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
      { path: "brief", lazy: () => import("@/features/website/pages/BriefPage") },
      {
        path: "creators/apply",
        lazy: () => import("@/features/website/pages/CreatorApplyPage"),
      },
      { path: "*", Component: NotFound },
    ],
  },
];
