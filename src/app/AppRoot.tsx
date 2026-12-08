import { Outlet } from "react-router";
import { ToastProvider } from "@/components/ui/Toast";
import { Providers } from "./providers";
import { useAppTheme } from "./useAppTheme";

/** Lazy layout route for the logged-in area (and /login). */
export function Component() {
  useAppTheme();
  return (
    <Providers>
      <ToastProvider>
        <meta name="robots" content="noindex" />
        <Outlet />
      </ToastProvider>
    </Providers>
  );
}
