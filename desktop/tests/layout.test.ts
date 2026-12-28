import { describe, expect, it } from "vitest";
import { keepPlaces } from "@shared/arrangement";
import type { Board } from "@shared/board";
import type { Box, Point } from "@/lib/geometry";
import { layoutBoard, surround, type Layout } from "@/features/board/layout";
import { board } from "./fixtures";

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const contains = (a: Box, b: Box) =>
  a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;
const segments = (points: Point[]) =>
  points.slice(1).map((p, i): Box => {
    const q = points[i];
    return {
      x: Math.min(p[0], q[0]),
      y: Math.min(p[1], q[1]),
      w: Math.abs(p[0] - q[0]),
      h: Math.abs(p[1] - q[1]),
    };
  });

function expectSound(layout: Layout, { parts: cards, wires }: Board = board) {
  const parts = Object.entries(layout.parts);
  for (const [a, boxA] of parts)
    for (const [b, boxB] of parts) if (a < b) expect(overlaps(boxA, boxB), `${a} and ${b}`).toBe(false);
  for (const p of cards) expect(contains(layout.groups[p.group], layout.parts[p.id]), p.id).toBe(true);
  for (const wire of wires) {
    expect(layout.wires[wire.id], wire.id).toBeDefined();
    const others = parts.filter(([id]) => id !== wire.from && id !== wire.to);
    for (const s of segments(layout.wires[wire.id]))
      for (const [id, box] of others) expect(overlaps(s, box), `${wire.id} crosses ${id}`).toBe(false);
  }
}

describe("layoutBoard", () => {
  it("overlaps nothing and routes every wire around the cards", () => expectSound(layoutBoard(board)));
  it("puts the start of the main flow at the top left", () => {
    // The main flow starts at "web", although "buyer" is listed first.
    const { web, ...others } = layoutBoard(board).parts;
    for (const [id, box] of Object.entries(others))
      expect(web.x < box.x || (web.x === box.x && web.y < box.y) || web.y < box.y, id).toBe(true);
  });
  it("always gives the same picture", () => expect(layoutBoard(board)).toEqual(layoutBoard(board)));
});

describe("surround", () => {
  const inner = layoutBoard(board);
  it.each(board.parts.map((p) => p.id))("opens the outer board around %s", (part) => {
    const [first, second] = surround(inner, [
      { board, part },
      { board, part: "api" },
    ]);
    expectSound(first.layout);
    expect(contains(first.layout.parts[part], inner)).toBe(true);
    expect(contains(second.layout.parts.api, first.layout)).toBe(true);
    for (const p of board.parts)
      if (p.id !== part)
        expect(first.layout.parts[p.id]).toMatchObject({ w: inner.parts.web.w, h: inner.parts.web.h });
  });
});

describe("a board that is drawn again", () => {
  const before = layoutBoard(board);
  const again = (next: Partial<Board>) => keepPlaces(board, { ...board, ...next });
  const wire = { ...board.wires[0], id: "new", from: "cache", to: "buyer" };
  const mail = board.parts.find((p) => p.id === "mail")!;

  it("keeps every part in place when only lines and flows are different", () => {
    const next = again({ wires: [...board.wires, wire], flows: [] });
    expect(layoutBoard(next).parts).toEqual(before.parts);
    // Also the next time, and the time after that.
    const later = keepPlaces(next, { ...board, wires: [wire], flows: [] });
    expect(layoutBoard(later).parts).toEqual(before.parts);
  });
  it("puts a new part where one left, and moves nothing else", () => {
    const parts = board.parts.map((p) => (p === mail ? { ...mail, id: "sms" } : p));
    const wires = board.wires.filter((w) => w.to !== "mail");
    const { mail: place, ...others } = before.parts;
    expect(layoutBoard(again({ parts, wires })).parts).toEqual({ ...others, sms: place });
  });
  it("finds room for new parts and groups, and closes the gaps of old ones", () => {
    const groups = [...board.groups.filter((g) => g.id !== "data"), { id: "out", label: "Outside" }];
    const parts = [
      ...board.parts.filter((p) => p.group !== "data" && p.id !== "api"),
      ...["sms", "push", "fax"].map((id) => ({ ...mail, id })),
      { ...mail, id: "post", group: "out" },
    ];
    const has = (id: string) => parts.some((p) => p.id === id);
    const next = again({
      groups,
      parts,
      wires: board.wires.filter((w) => has(w.from) && has(w.to)),
      flows: [],
    });
    expect(next.arrangedAs).toBeDefined();
    expectSound(layoutBoard(next), next);
  });
  it("starts over when hardly anything is left of it", () => {
    const parts = board.parts.map((p, i) => (i < 5 ? { ...p, id: `${p.id}2` } : p));
    expect(again({ parts }).arrangedAs).toBeUndefined();
  });
});
