import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { nav, navHref, type NavItem } from "@/app/nav";
import { Logo } from "@/components/brand/Logo";
import type { Role } from "@/features/auth/redirect";
import { cn } from "@/lib/cn";
import { ManagedByMira } from "./BrandMark";
import { CountBadge } from "./CountBadge";
import { useBadges, useBrandName, useChannels } from "./useShellData";

type Props = { role: Role; onNavigate?: () => void; footer?: ReactNode };

/** Used as the desktop column and as the contents of the drawer. */
export function Sidebar({ role, onNavigate, footer }: Props) {
  const { items, channelsTitle, search, roleLabel } = nav[role];
  const channels = useChannels();
  const badges = useBadges();
  const brandName = useBrandName();
  const messagesItem = items.find((i) => i.messages);

  const link = (item: NavItem, label = item.label, compact = false) => {
    const count = item.badge ? badges[item.badge] : undefined;
    return (
      <li key={item.path}>
        <NavLink
          to={navHref(role, item.path)}
          end={!item.path}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex min-h-11 items-center justify-between gap-2 rounded-sm px-3 transition hover:bg-sidebar-input",
              compact ? "text-sm lg:min-h-8" : "text-[15px] lg:min-h-9",
              (count ?? 0) > 0 && compact && "font-bold",
              isActive && "bg-sidebar-active font-bold hover:bg-sidebar-active",
            )
          }
        >
          <span className="truncate">{label}</span>
          <CountBadge count={count} />
        </NavLink>
      </li>
    );
  };

  return (
    <div className="on-dark flex h-full min-h-0 flex-col bg-sidebar text-sidebar-fg">
      <div className="px-5 pt-6 pb-4">
        {role === "brand" ? (
          <>
            <p className="truncate text-[17px] font-bold">{brandName ?? "Your brand"}</p>
            <p className="text-xs text-sidebar-muted">
              <ManagedByMira full />
            </p>
          </>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Logo tone="cream" className="-m-[5px] w-[70px]" />
            <span className="rounded-[5px] bg-badge px-2 py-0.5 text-[11px] font-bold text-badge-fg uppercase">
              {roleLabel}
            </span>
          </div>
        )}
      </div>

      {search && (
        <div className="relative mx-4 mb-3">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-sidebar-muted"
          />
          {/* Stub: search is not wired up yet. */}
          <input
            type="search"
            aria-label="Search Mira"
            placeholder="Search Mira"
            className="h-[34px] w-full rounded-sm bg-sidebar-input pr-3 pl-8 text-base text-sidebar-fg placeholder:text-sidebar-muted lg:text-sm"
          />
        </div>
      )}

      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        <ul className="space-y-0.5">{items.filter((i) => !i.messages).map((i) => link(i))}</ul>

        {channelsTitle && (
          <section className="mt-4">
            <h2 className="px-3 pb-1 font-sans text-xs font-bold tracking-body text-sidebar-muted">
              {channelsTitle}
            </h2>
            {channels.length === 0 ? (
              <p className="px-3 py-1.5 text-sm text-sidebar-muted">None yet</p>
            ) : (
              <ul>
                {channels.map((channel) => (
                  <li key={channel.slug}>
                    <NavLink
                      to={channel.href}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          "flex min-h-11 items-center rounded-sm px-3 text-sm lg:min-h-8",
                          isActive && "bg-sidebar-input font-bold",
                        )
                      }
                    >
                      <span className="truncate"># {channel.slug}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {messagesItem && (
          <section className="mt-4">
            <h2 className="px-3 pb-1 font-sans text-xs font-bold tracking-body text-sidebar-muted">
              Messages
            </h2>
            <ul>{link(messagesItem, "Mira team", true)}</ul>
          </section>
        )}
      </nav>

      {footer}
    </div>
  );
}
