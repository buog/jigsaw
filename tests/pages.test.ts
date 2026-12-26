import { describe, expect, it } from "vitest";
import { pageOf } from "@/lib/pages";

describe("pageOf", () => {
  const items = [1, 2, 3, 4, 5, 6, 7];

  it("splits a list into pages without losing anything", () => {
    const pages = [0, 1, 2].map((i) => pageOf(items, i, 3));
    expect(pages.flatMap((p) => p.items)).toEqual(items);
    expect(pages.map((p) => p.count)).toEqual([3, 3, 3]);
  });

  it("has no spare page when the list fits exactly", () => {
    expect(pageOf([1, 2, 3], 0, 3).count).toBe(1);
  });

  it("falls back to the last page when the list shrinks", () => {
    expect(pageOf([1, 2, 3, 4], 5, 3)).toEqual({ items: [4], index: 1, count: 2 });
  });

  it("gives one empty page for an empty list", () => {
    expect(pageOf([], 0, 3)).toEqual({ items: [], index: 0, count: 1 });
  });
});
