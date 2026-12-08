import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { nav, pageTitle } from "@/app/nav";
import { useMe } from "@/features/auth/api";
import { Drawer } from "./Drawer";
import { DrawerAccount } from "./DrawerAccount";
import { MobileTabBar } from "./MobileTabBar";
import { Rail } from "./Rail";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

/** ≥1024px rail + sidebar; 640–1023px drawer; below 640px bottom tabs. */
export function Component() {
  const { data: me } = useMe();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Any navigation closes the drawer, including browser back and the account menu.
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setDrawerOpen(false);
  }
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => desktop.matches && setDrawerOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  // RequireActive has already loaded the profile.
  if (!me) return null;

  const closeDrawer = () => setDrawerOpen(false);
  const openDrawer = () => setDrawerOpen(true);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-text">
      <Rail me={me} />
      <div className="hidden w-[269px] shrink-0 lg:block">
        <Sidebar role={me.role} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar me={me} title={pageTitle(me.role, pathname)} onMenu={openDrawer} />
        <main
          ref={main}
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-[18px] sm:p-7 sm:pb-[calc(1.75rem+env(safe-area-inset-bottom))]"
        >
          <Outlet />
        </main>
        <MobileTabBar role={me.role} onMore={openDrawer} />
      </div>

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Sidebar
          role={me.role}
          onNavigate={closeDrawer}
          footer={nav[me.role].menuButtonOnPhone && <DrawerAccount me={me} />}
        />
      </Drawer>
    </div>
  );
}
