import type { BadgeKey } from "@/app/nav";
import { useMe } from "@/features/auth/api";
import { useMyCampaigns, useShortlistProjects } from "@/features/campaigns/api";
import { useMyBrandName } from "@/features/brands/api";
import { useUnreadCounts } from "@/features/messages/api";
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

/** Counts per menu item: brand approvals and creator invites (P07), unread messages (P10). */
export function useBadges(): Partial<Record<BadgeKey, number>> {
  const approvals = useShortlistProjects().data?.reduce((n, p) => n + p.pending, 0) ?? 0;
  const invites = useMyCampaigns().data?.filter((c) => c.status === "invited").length ?? 0;
  const unread = useUnreadCounts().data?.unread_messages ?? 0;
  return { approvals, invites, inbox: unread, messages: unread };
}

/** The signed-in brand's name (only queried for brand users). */
export function useBrandName(): string | null {
  return useMyBrandName().data ?? null;
}
