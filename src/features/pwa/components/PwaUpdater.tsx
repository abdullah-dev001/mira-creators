import { useState } from "react";
import { useLocation } from "react-router";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "@/components/ui/Button";
import { isAppPath } from "../paths";

/**
 * Registers the service worker (app area only: mounted by AppRoot, and only on app paths) and
 * shows "New version available → Refresh" when a new deploy is waiting.
 */
export function PwaUpdater() {
  const { pathname } = useLocation();
  const [active, setActive] = useState(false);
  // Latched: once the app area was opened, the prompt stays mounted.
  if (!active && isAppPath(pathname)) setActive(true);
  return active ? <UpdatePrompt /> : null;
}

function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Long-open tabs/installed apps check for a new deploy every hour.
      if (registration) setInterval(() => registration.update(), 60 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-60 flex items-center gap-3 rounded-lg border border-border bg-surface py-2 pr-2 pl-4 text-sm text-text shadow-pop sm:right-5 sm:left-auto sm:w-96"
    >
      <p className="flex-1">New version available.</p>
      <Button variant="quiet" size="sm" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
      <Button size="sm" onClick={() => updateServiceWorker(true)}>
        Refresh
      </Button>
    </div>
  );
}
