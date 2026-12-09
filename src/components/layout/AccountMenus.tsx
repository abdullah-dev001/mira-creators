import { useNavigate } from "react-router";
import { nav, navHref } from "@/app/nav";
import { Avatar } from "@/components/ui/Avatar";
import { Dropdown } from "@/components/ui/Dropdown";
import { useSignOut } from "@/features/auth/api";
import type { Profile } from "@/features/auth/redirect";
import { useInstallPrompt } from "@/features/pwa/install";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/stores/ui";

export { NotificationsMenu } from "@/features/notifications/components/NotificationsMenu";

type Props = {
  me: Profile;
  shape?: "circle" | "square";
  /** Phones have no sidebar or theme button on screen, so the menu carries those. */
  phone?: boolean;
  className?: string;
};

export function UserMenu({ me, shape = "circle", phone = false, className }: Props) {
  const navigate = useNavigate();
  const signOut = useSignOut();
  const install = useInstallPrompt();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const { roleLabel, items, phoneMenu } = nav[me.role];
  const name = me.full_name || "Your account";
  const go = (path: string) => () => navigate(navHref(me.role, path));

  const pages = phone && phoneMenu ? items.filter((i) => phoneMenu.includes(i.path)) : [];

  return (
    <Dropdown
      header={
        <>
          <p className="truncate text-sm font-bold">{name}</p>
          <p className="text-xs text-muted">{roleLabel}</p>
        </>
      }
      trigger={
        <button
          type="button"
          aria-label="Account menu"
          className={cn("grid size-11 shrink-0 cursor-pointer place-items-center", className)}
        >
          <Avatar name={name} shape={shape} />
        </button>
      }
      items={[
        ...(pages.length
          ? pages.map((i) => ({ label: i.label, onSelect: go(i.path) }))
          : [{ label: "Profile", onSelect: go("profile") }]),
        ...(phone
          ? [
              {
                label: theme === "dark" ? "Light theme" : "Dark theme",
                onSelect: () => setTheme(theme === "dark" ? "light" : "dark"),
              },
            ]
          : []),
        ...(install ? [{ label: "Install app", onSelect: () => void install() }] : []),
        { label: "Log out", onSelect: () => signOut.mutate() },
      ]}
    />
  );
}
