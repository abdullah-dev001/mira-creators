import { Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Props = { icon?: LucideIcon; title: string; action?: ReactNode };

export function EmptyState({ icon: Icon = Inbox, title, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 px-5 py-10 text-center">
      <Icon aria-hidden="true" className="size-6 text-muted" />
      <p className="text-sm text-muted">{title}</p>
      {action}
    </div>
  );
}
