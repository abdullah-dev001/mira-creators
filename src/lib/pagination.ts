import type { InfiniteData, QueryClient, QueryKey } from "@tanstack/react-query";

/** Rows per page for every list (server caps RPC pages at 100). */
export const PAGE_SIZE = 30;

/** One page of a keyset-paginated list; `next` is the cursor for the following page. */
export type Page<Row, Cursor> = { rows: Row[]; next: Cursor | null };
export type Pages<Row, Cursor = unknown> = InfiniteData<Page<Row, Cursor>, Cursor | null>;

/** A full page means there may be more: the cursor is the last row's sort key. */
export function toPage<Row, Cursor>(
  rows: Row[],
  limit: number,
  cursorOf: (row: Row) => Cursor,
): Page<Row, Cursor> {
  const last = rows.at(-1);
  return { rows, next: rows.length >= limit && last ? cursorOf(last) : null };
}

/** Shared options for useInfiniteQuery over Page<Row, Cursor>. */
export const pageParams = {
  initialPageParam: null,
  getNextPageParam: <Row, Cursor>(last: Page<Row, Cursor>) => last.next,
} as const;

export const flatRows = <Row>(data: Pages<Row> | undefined): Row[] =>
  data?.pages.flatMap((p) => p.rows) ?? [];

type KeyPart = { column: string; value: string | number; ascending: boolean };

const quote = (v: string | number) => `"${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * PostgREST `or` filter for "rows after this one" in an ORDER BY over `keys`
 * (the last key must be unique, e.g. id): (a > x) or (a = x and b > y) or …
 */
export function keysetFilter(keys: KeyPart[]): string {
  return keys
    .map((k, i) => {
      const cmp = `${k.column}.${k.ascending ? "gt" : "lt"}.${quote(k.value)}`;
      const eqs = keys.slice(0, i).map((p) => `${p.column}.eq.${quote(p.value)}`);
      return eqs.length ? `and(${[...eqs, cmp].join(",")})` : cmp;
    })
    .join(",");
}

/** LIKE pattern with the user's % and _ taken literally. */
export const likeTerm = (s: string) => s.trim().replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Updates (or removes, when `fn` returns null) rows in every cached page under `key`.
 * Returns a rollback for optimistic updates.
 */
export function patchPages<Row>(
  client: QueryClient,
  key: QueryKey,
  fn: (row: Row) => Row | null,
) {
  const before = client.getQueriesData<Pages<Row>>({ queryKey: key });
  client.setQueriesData<Pages<Row>>({ queryKey: key }, (data) =>
    data && Array.isArray(data.pages)
      ? {
          ...data,
          pages: data.pages.map((p) => ({
            ...p,
            rows: p.rows.flatMap((r) => {
              const next = fn(r);
              return next ? [next] : [];
            }),
          })),
        }
      : data,
  );
  return () => before.forEach(([k, data]) => client.setQueryData(k, data));
}
