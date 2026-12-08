import { useUiStore } from "@/stores/ui";
import { Button } from "./Button";

export function ThemeToggle() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <Button variant="outline" size="sm" onClick={() => setTheme(next)}>
      {next === "light" ? "Light theme" : "Dark theme"}
    </Button>
  );
}
