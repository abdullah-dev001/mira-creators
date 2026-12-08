import { House, MessageSquare, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import { messagesPath, navHref } from "@/app/nav";
import type { Profile } from "@/features/auth/redirect";
import { cn } from "@/lib/cn";
import { NotificationsMenu, UserMenu } from "./AccountMenus";
import { BrandMark } from "./BrandMark";
import { useBrandName } from "./useShellData";

const itemClasses = "size-10 rounded-md text-sidebar-muted hover:bg-sidebar-active";

function RailLink({ to, label, icon: Icon, active }: RailLinkProps) {
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? "true" : undefined}
      className={cn(
        "grid place-items-center transition",
        itemClasses,
        active && "bg-sidebar-active text-sidebar-fg",
      )}
    >
      <Icon aria-hidden="true" className="size-[18px]" />
    </Link>
  );
}

type RailLinkProps = { to: string; label: string; icon: LucideIcon; active: boolean };

/** Desktop only: workspace icons, notifications and the account menu. */
export function Rail({ me }: { me: Profile }) {
  const { pathname } = useLocation();
  const brandName = useBrandName();
  const messages = navHref(me.role, messagesPath(me.role));
  const inMessages = pathname.startsWith(messages);

  return (
    <div className="on-dark hidden w-[68px] shrink-0 flex-col items-center gap-3.5 bg-rail py-3.5 lg:flex">
      <BrandMark name={me.role === "brand" ? brandName : null} className="size-10" />
      <nav aria-label="Workspace" className="flex flex-col gap-3.5">
        <RailLink to={navHref(me.role, "")} label="Home" icon={House} active={!inMessages} />
        <RailLink to={messages} label="Messages" icon={MessageSquare} active={inMessages} />
      </nav>
      <NotificationsMenu className={cn(itemClasses, "hover:text-sidebar-fg sm:size-10")} />
      <UserMenu me={me} shape="square" className="mt-auto size-9" />
    </div>
  );
}
