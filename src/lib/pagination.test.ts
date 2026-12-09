import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { flatRows, keysetFilter, patchPages, toPage, type Pages } from "./pagination";

describe("keysetFilter", () => {
  it("builds (a > x) or (a = x and b > y) with quoted values", () => {
    expect(
      keysetFilter([
        { column: "created_at", value: "2026-12-09T10:00:00.5+00:00", ascending: false },
        { column: "id", value: "abc", ascending: false },
      ]),
    ).toBe(
      'created_at.lt."2026-12-09T10:00:00.5+00:00",and(created_at.eq."2026-12-09T10:00:00.5+00:00",id.lt."abc")',
    );
  });

  it("escapes quotes and backslashes in values", () => {
    expect(keysetFilter([{ column: "name", value: 'Al "B" \\ C', ascending: true }])).toBe(
      'name.gt."Al \\"B\\" \\\\ C"',
    );
  });

  it("handles three keys", () => {
    expect(
      keysetFilter([
        { column: "a", value: 1, ascending: true },
        { column: "b", value: 2, ascending: true },
        { column: "c", value: 3, ascending: true },
      ]),
    ).toBe('a.gt."1",and(a.eq."1",b.gt."2"),and(a.eq."1",b.eq."2",c.gt."3")');
  });
});

describe("toPage", () => {
  it("gives a cursor only for a full page", () => {
    const rows = [{ id: "1" }, { id: "2" }];
    expect(toPage(rows, 2, (r) => r.id).next).toBe("2");
    expect(toPage(rows, 3, (r) => r.id).next).toBeNull();
    expect(toPage([], 3, (r: { id: string }) => r.id).next).toBeNull();
  });
});

describe("patchPages", () => {
  it("updates and removes rows across pages, and rolls back", () => {
    const client = new QueryClient();
    const key = ["things", "list"];
    const data: Pages<{ id: string; n: number }> = {
      pages: [
        { rows: [{ id: "a", n: 1 }, { id: "b", n: 2 }], next: "b" },
        { rows: [{ id: "c", n: 3 }], next: null },
      ],
      pageParams: [null, "b"],
    };
    client.setQueryData(key, data);
    const rollback = patchPages<{ id: string; n: number }>(client, ["things"], (r) =>
      r.id === "a" ? null : r.id === "c" ? { ...r, n: 30 } : r,
    );
    const after = flatRows(client.getQueryData<Pages<{ id: string; n: number }>>(key));
    expect(after).toEqual([
      { id: "b", n: 2 },
      { id: "c", n: 30 },
    ]);
    rollback();
    expect(flatRows(client.getQueryData<Pages<{ id: string; n: number }>>(key))).toHaveLength(3);
  });
});
