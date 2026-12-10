import { Ellipsis } from "lucide-react";
import { NavLink, useLocation } from "react-router";
import { nav, navHref } from "@/app/nav";
import type { Role } from "@/features/auth/redirect";
import { cn } from "@/lib/cn";
import { CountBadge } from "./CountBadge";
import { useBadges, useMenuBadgeCount } from "./useShellData";

const tabClasses =
  "relative flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 text-[11px] text-muted";
const activeClasses = "font-bold text-accent";

/** Phones only. Padding keeps the tabs clear of the iPhone home bar. */
export function MobileTabBar({ role, onMore }: { role: Role; onMore: () => void }) {
  const { items, moreTab } = nav[role];
  const badges = useBadges();
  const menuCount = useMenuBadgeCount(role);
  const { pathname } = useLocation();
  const tabs = items.filter((i) => i.tab);
  // "More" is highlighted while the open page has no tab of its own.
  const inMore = !tabs.some((i) => i.path === (pathname.split("/")[3] ?? ""));

  return (
    <nav
      aria-label="Tabs"
      className="flex shrink-0 border-t border-border bg-topbar px-1 pt-1.5 pb-[max(18px,env(safe-area-inset-bottom))] sm:hidden"
    >
      {tabs.map((item) => (
        <NavLink
          key={item.path}
          to={navHref(role, item.path)}
          end={!item.path}
          className={({ isActive }) => cn(tabClasses, isActive && activeClasses)}
        >
          <span className="relative">
            <item.icon aria-hidden="true" className="size-[22px]" />
            <CountBadge
              count={item.badge ? badges[item.badge] : undefined}
              className="absolute -top-1.5 left-3 h-3.5 min-w-4 px-1 text-[10px]"
            />
          </span>
          {item.tab}
        </NavLink>
      ))}
      {moreTab && (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={menuCount ? `More, ${menuCount} unread` : "More"}
          onClick={onMore}
          className={cn(tabClasses, inMore && activeClasses)}
        >
          <span className="relative">
            <Ellipsis aria-hidden="true" className="size-[22px]" />
            <CountBadge
              count={menuCount}
              className="absolute -top-1.5 left-3 h-3.5 min-w-4 px-1 text-[10px]"
            />
          </span>
          More
        </button>
      )}
    </nav>
  );
}
