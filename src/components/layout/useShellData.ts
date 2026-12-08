import type { BadgeKey } from "@/app/nav";
import { useMe } from "@/features/auth/api";
import { useMyBrandName } from "@/features/brands/api";
import { useChannelProjects } from "@/features/projects/api";

// Stubs: the shell is ready for this data, the queries arrive with their phases.

export type Channel = { slug: string; href: string };

/** Active projects as "# slug": admin sees all, a brand only its own (RLS). */
export function useChannels(): Channel[] {
  const role = useMe().data?.role;
  const projects = useChannelProjects().data ?? [];
  if (role !== "admin" && role !== "brand") return [];
  const base = role === "admin" ? "/app/admin/projects" : "/app/brand/campaigns";
  return projects.map((p) => ({ slug: p.slug, href: `${base}/${p.id}` }));
}

/** Unread counts per menu item (P10, P13). */
export function useBadges(): Partial<Record<BadgeKey, number>> {
  return {};
}

/** The signed-in brand's name (only queried for brand users). */
export function useBrandName(): string | null {
  return useMyBrandName().data ?? null;
}
