import { describe, expect, it } from "vitest";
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

function expectSound(layout: Layout) {
  const parts = Object.entries(layout.parts);
  for (const [a, boxA] of parts)
    for (const [b, boxB] of parts) if (a < b) expect(overlaps(boxA, boxB), `${a} and ${b}`).toBe(false);
  for (const p of board.parts) expect(contains(layout.groups[p.group], layout.parts[p.id]), p.id).toBe(true);
  for (const wire of board.wires) {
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
