import type { BadgeKey } from "@/app/nav";

// Stubs: the shell is ready for this data, the queries arrive with their phases.

export type Channel = { slug: string; href: string };

/** Active projects as "# slug" (P06). */
export function useChannels(): Channel[] {
  return [];
}

/** Unread counts per menu item (P10, P13). */
export function useBadges(): Partial<Record<BadgeKey, number>> {
  return {};
}

/** The signed-in brand's name (P04). */
export function useBrandName(): string | null {
  return null;
}
