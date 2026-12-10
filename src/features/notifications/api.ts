import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/api";
import type { Database } from "@/lib/database.types";
import { PAGE_SIZE, keysetFilter, pageParams, patchPages, toPage } from "@/lib/pagination";
import { supabase } from "@/lib/supabase";

export type Notification = Database["public"]["Tables"]["notifications"]["Row"];
export type Badges = Database["public"]["Functions"]["my_badges"]["Returns"][number];
export type ActivityRow =
  Database["public"]["Functions"]["project_activity_page"]["Returns"][number];
type Cursor = { at: string; id: string };

/** Badges and the bell poll every 60 s, only while the tab is visible (no realtime). */
export const BADGE_POLL = 60_000;

export const notificationKeys = {
  all: ["notifications"] as const,
  list: () => [...notificationKeys.all, "list"] as const,
  badges: ["badges"] as const,
  activity: (projectId: string) => ["activity", projectId] as const,
  today: ["admin-today"] as const,
};

const EMPTY_BADGES: Badges = {
  approvals: 0,
  invites: 0,
  unread_messages: 0,
  unread_notifications: 0,
  unread_announcements: 0,
};

/** Every nav count + unread notifications in one call. */
export function useMyBadges() {
  const signedIn = Boolean(useMe().data);
  const client = useQueryClient();
  return useQuery({
    queryKey: notificationKeys.badges,
    enabled: signedIn,
    refetchInterval: BADGE_POLL,
    refetchIntervalInBackground: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_badges");
      if (error) throw error;
      // No row = the account is no longer active (suspended while signed in): reload the
      // profile so the app shows the suspended screen instead of empty pages.
      if (data.length === 0) void client.invalidateQueries({ queryKey: ["me"] });
      return data[0] ?? EMPTY_BADGES;
    },
  });
}

const cursorOf = (n: { created_at: string; id: string }): Cursor => ({
  at: n.created_at,
  id: n.id,
});

/** The caller's notifications (RLS: own rows only), newest first, keyset-paginated. */
export function useNotifications(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(),
    enabled,
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as Cursor | null;
      let q = supabase
        .from("notifications")
        .select("id, type, title, body, link, read_at, created_at, user_id")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(PAGE_SIZE);
      if (cursor) {
        q = q.or(
          keysetFilter([
            { column: "created_at", value: cursor.at, ascending: false },
            { column: "id", value: cursor.id, ascending: false },
          ]),
        );
      }
      const { data, error } = await q;
      if (error) throw error;
      return toPage(data, PAGE_SIZE, cursorOf);
    },
  });
}

function useOptimisticRead() {
  const client = useQueryClient();
  return (match: (n: Notification) => boolean) => {
    const now = new Date().toISOString();
    let marked = 0;
    const rollbackList = patchPages<Notification>(client, notificationKeys.list(), (n) => {
      if (n.read_at || !match(n)) return n;
      marked += 1;
      return { ...n, read_at: now };
    });
    const badges = client.getQueryData<Badges>(notificationKeys.badges);
    if (badges) {
      client.setQueryData<Badges>(notificationKeys.badges, {
        ...badges,
        unread_notifications: Math.max(0, badges.unread_notifications - marked),
      });
    }
    return () => {
      rollbackList();
      if (badges) client.setQueryData(notificationKeys.badges, badges);
    };
  };
}

export function useMarkRead() {
  const client = useQueryClient();
  const optimistic = useOptimisticRead();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .is("read_at", null);
      if (error) throw error;
    },
    onMutate: (id) => ({ rollback: optimistic((n) => n.id === id) }),
    onError: (_e, _id, ctx) => ctx?.rollback(),
    onSettled: () => client.invalidateQueries({ queryKey: notificationKeys.badges }),
  });
}

export function useMarkAllRead() {
  const client = useQueryClient();
  const optimistic = useOptimisticRead();
  return useMutation({
    // RLS limits the update to the caller's own rows.
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .is("read_at", null);
      if (error) throw error;
    },
    onMutate: () => ({ rollback: optimistic(() => true) }),
    onError: (_e, _v, ctx) => ctx?.rollback(),
    onSettled: () => {
      client.invalidateQueries({ queryKey: notificationKeys.badges });
      client.invalidateQueries({ queryKey: notificationKeys.list() });
    },
  });
}

/** Project timeline: admin every action; brand the allow-listed ones (checked in the DB). */
export function useProjectActivity(projectId: string) {
  return useInfiniteQuery({
    queryKey: notificationKeys.activity(projectId),
    ...pageParams,
    queryFn: async ({ pageParam }) => {
      const cursor = pageParam as Cursor | null;
      const { data, error } = await supabase.rpc("project_activity_page", {
        p_project: projectId,
        p_cursor: cursor,
        p_limit: PAGE_SIZE,
      });
      if (error) throw error;
      return toPage(data, PAGE_SIZE, cursorOf);
    },
  });
}

/** Admin Home: overdue / due counts. */
export function useAdminToday() {
  return useQuery({
    queryKey: notificationKeys.today,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_today");
      if (error) throw error;
      return data[0];
    },
  });
}
