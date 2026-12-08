import { useLayoutEffect } from "react";
import { useUiStore } from "@/stores/ui";

const websiteBody = ["bg-cream", "text-charcoal"];

/** Applies the app theme while the logged-in area is mounted, and restores the website look after. */
export function useAppTheme() {
  const theme = useUiStore((s) => s.theme);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useLayoutEffect(() => {
    document.body.classList.remove(...websiteBody);
    document.body.dataset.app = "";
    return () => {
      document.body.classList.add(...websiteBody);
      delete document.body.dataset.app;
      document.documentElement.dataset.theme = "light";
    };
  }, []);
}
