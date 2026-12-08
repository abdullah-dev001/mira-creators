import { Outlet } from "react-router";
import { ToastProvider } from "@/components/ui/Toast";
import { useAppTheme } from "./useAppTheme";

/** The logged-in area follows the app theme; the auth pages keep the website look. */
export function Component() {
  useAppTheme();
  return (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  );
}
