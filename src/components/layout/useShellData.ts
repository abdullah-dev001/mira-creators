import { nav, type BadgeKey } from "@/app/nav";
import type { Role } from "@/features/auth/redirect";
import { useMe } from "@/features/auth/api";
import { useMyBrandName } from "@/features/brands/api";
import { useMyBadges } from "@/features/notifications/api";
import { useChannelProjects } from "@/features/projects/api";

export type Channel = { slug: string; href: string };

/** Active projects as "# slug": admin sees all, a brand only its own (RLS). */
export function useChannels(): Channel[] {
  const role = useMe().data?.role;
  const projects = useChannelProjects().data ?? [];
  if (role !== "admin" && role !== "brand") return [];
  const base = role === "admin" ? "/app/admin/projects" : "/app/brand/campaigns";
  return projects.map((p) => ({ slug: p.slug, href: `${base}/${p.id}` }));
}

/** Counts per menu item from one my_badges() call (polled every 60 s while visible). */
export function useBadges(): Partial<Record<BadgeKey, number>> {
  const b = useMyBadges().data;
  const unread = b?.unread_messages ?? 0;
  return {
    approvals: b?.approvals ?? 0,
    invites: b?.invites ?? 0,
    inbox: unread,
    messages: unread,
    announcements: b?.unread_announcements ?? 0,
  };
}

/** The signed-in brand's name (only queried for brand users). */
export function useBrandName(): string | null {
  return useMyBrandName().data ?? null;
}

/**
 * Phones: unread counts of menu items that have no tab of their own (admin "More", brand menu
 * button, creator avatar menu), summed for the dot on that button. Same my_badges() call.
 */
export function useMenuBadgeCount(role: Role): number {
  const badges = useBadges();
  const { items, phoneMenu } = nav[role];
  const hidden = phoneMenu
    ? items.filter((i) => phoneMenu.includes(i.path))
    : items.filter((i) => !i.tab);
  return hidden.reduce((sum, i) => sum + (i.badge ? (badges[i.badge] ?? 0) : 0), 0);
}
