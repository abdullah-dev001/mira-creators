import { Menu } from "lucide-react";
import { nav } from "@/app/nav";
import { IconButton } from "@/components/ui/IconButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { Profile } from "@/features/auth/redirect";
import { NotificationsMenu, UserMenu } from "./AccountMenus";
import { BrandMark, ManagedByMira } from "./BrandMark";
import { CountBadge } from "./CountBadge";
import { useBrandName, useMenuBadgeCount } from "./useShellData";

type Props = { me: Profile; title: string; onMenu: () => void };

export function Topbar({ me, title, onMenu }: Props) {
  const brandName = useBrandName();
  const { roleLabel, menuButtonOnPhone } = nav[me.role];
  const menuCount = useMenuBadgeCount(me.role);

  const menuButton = (
    <IconButton aria-label="Open menu" aria-haspopup="dialog" onClick={onMenu}>
      <Menu aria-hidden="true" className="size-5" />
    </IconButton>
  );

  return (
    <header className="shrink-0 border-b border-border bg-topbar pt-[env(safe-area-inset-top)]">
      {/* Phone */}
      <div className="flex h-16 items-center gap-2.5 px-[18px] sm:hidden">
        <BrandMark name={me.role === "brand" ? brandName : null} className="size-[34px]" />
        {me.role === "brand" ? (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[15px] font-bold">{brandName ?? "Your brand"}</p>
            <p className="text-[11px] text-muted">
              <ManagedByMira />
            </p>
          </div>
        ) : (
          <span className="rounded-[5px] bg-badge px-2 py-0.5 text-[11px] font-bold text-badge-fg uppercase">
            {roleLabel}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {menuButtonOnPhone ? (
            <>
              <NotificationsMenu className="bg-inset" />
              <span className="relative rounded-md bg-inset">
                <IconButton
                  aria-label={menuCount ? `Open menu, ${menuCount} unread` : "Open menu"}
                  aria-haspopup="dialog"
                  onClick={onMenu}
                >
                  <Menu aria-hidden="true" className="size-5" />
                </IconButton>
                <CountBadge
                  count={menuCount}
                  className="pointer-events-none absolute -top-1 -right-1 h-3.5 min-w-4 px-1 text-[10px]"
                />
              </span>
            </>
          ) : (
            <>
              <NotificationsMenu className="bg-inset" />
              <UserMenu me={me} phone />
            </>
          )}
        </div>
      </div>

      {/* Tablet and desktop. The rail carries bell and avatar from 1024px, so they hide here. */}
      <div className="hidden h-16 items-center gap-3 px-4 sm:flex lg:px-7">
        <span className="lg:hidden">{menuButton}</span>
        <p className="truncate text-[15px] font-bold">{title}</p>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <div className="flex items-center gap-1 lg:hidden">
            <NotificationsMenu />
            <UserMenu me={me} />
          </div>
        </div>
      </div>
    </header>
  );
}
