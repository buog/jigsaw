import { expect, it } from "vitest";
import { layoutBoard } from "@/features/board/layout";
import { neighboursOf } from "@/features/board/model";
import { partTowards, type Direction } from "@/features/board/walk";
import { board } from "./fixtures";

const { parts } = layoutBoard(board);
const DIRECTIONS: Direction[] = ["left", "right", "up", "down"];

it("starts at the top left", () => {
  const first = partTowards(board, null, "right")!;
  const corner = (id: string) => parts[id].x + parts[id].y;
  expect(Object.keys(parts).every((id) => corner(first) <= corner(id))).toBe(true);
});

it("goes the way the arrow points, and never to where it already is", () => {
  for (const { id } of board.parts)
    for (const direction of DIRECTIONS) {
      const next = partTowards(board, id, direction);
      if (!next) continue;
      const [from, to] = [parts[id], parts[next]];
      expect(next).not.toBe(id);
      if (direction === "right") expect(to.x).toBeGreaterThanOrEqual(from.x + from.w);
      if (direction === "left") expect(to.x + to.w).toBeLessThanOrEqual(from.x);
      if (direction === "down") expect(to.y).toBeGreaterThanOrEqual(from.y + from.h);
      if (direction === "up") expect(to.y + to.h).toBeLessThanOrEqual(from.y);
    }
});

it("follows a connection before going to a part that is only near", () => {
  const isRightOf = (id: string, from: string) => parts[id].x >= parts[from].x + parts[from].w;
  for (const { id } of board.parts) {
    const connected = neighboursOf(board, id).filter((other) => isRightOf(other, id));
    if (connected.length) expect(connected).toContain(partTowards(board, id, "right"));
  }
});

it("can reach every part from the first one", () => {
  const reached = new Set([partTowards(board, null, "right")!]);
  for (const id of reached)
    for (const direction of DIRECTIONS) {
      const next = partTowards(board, id, direction);
      if (next) reached.add(next);
    }
  expect(reached.size).toBe(board.parts.length);
});
