import { Bell } from "lucide-react";
import { useNavigate } from "react-router";
import { nav, navHref } from "@/app/nav";
import { Avatar } from "@/components/ui/Avatar";
import { Dropdown } from "@/components/ui/Dropdown";
import { IconButton } from "@/components/ui/IconButton";
import { useSignOut } from "@/features/auth/api";
import type { Profile } from "@/features/auth/redirect";
import { cn } from "@/lib/cn";
import { useUiStore } from "@/stores/ui";

/** Placeholder until notifications exist (P13). */
export function NotificationsMenu({ className }: { className?: string }) {
  return (
    <Dropdown
      trigger={
        <IconButton aria-label="Notifications" className={className}>
          <Bell aria-hidden="true" className="size-[18px]" />
        </IconButton>
      }
      items={[{ label: "No notifications yet", disabled: true, onSelect: () => {} }]}
    />
  );
}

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
        { label: "Log out", onSelect: () => signOut.mutate() },
      ]}
    />
  );
}
