import { nav } from "@/app/nav";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { Profile } from "@/features/auth/redirect";
import { UserMenu } from "./AccountMenus";

/** Phone drawer footer for roles whose top bar has only the menu button. */
export function DrawerAccount({ me }: { me: Profile }) {
  return (
    <div className="flex items-center gap-2 border-t border-sidebar-active px-3 py-3 sm:hidden">
      <UserMenu me={me} shape="square" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-bold">{me.full_name || "Your account"}</p>
        <p className="text-xs text-sidebar-muted">{nav[me.role].roleLabel}</p>
      </div>
      {/* The theme button is styled for page backgrounds, so give it one. */}
      <span className="rounded-sm bg-surface">
        <ThemeToggle />
      </span>
    </div>
  );
}
