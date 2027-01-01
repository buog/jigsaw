import type { Board } from "@shared/board";
import type { Box } from "@/lib/geometry";
import { layoutBoard } from "./layout";
import { neighboursOf } from "./model";

export type Direction = "left" | "right" | "up" | "down";

/** A part that is far off to the side is less what an arrow key points at than one further ahead. */
const SIDEWAYS = 2;

/** The part to go to with an arrow key: one it is connected with if there is any that way, or else the nearest. */
export function partTowards(board: Board, from: string | null, direction: Direction): string | null {
  const { parts } = layoutBoard(board);
  const start = from && parts[from];
  if (!start) return firstPart(parts);
  const nearest = (ids: string[]) =>
    ids
      .map((id) => ({ id, cost: costOf(start, parts[id], direction) }))
      .filter(({ cost }) => cost !== null)
      .sort((a, b) => a.cost! - b.cost!)[0]?.id;
  return nearest(neighboursOf(board, from)) ?? nearest(Object.keys(parts)) ?? null;
}

/** Where reading starts: at the top left. */
const firstPart = (parts: Record<string, Box>) =>
  Object.entries(parts).sort(([, a], [, b]) => a.x + a.y - (b.x + b.y))[0]?.[0] ?? null;

/** How far it is to go there, or null if it is not that way. */
function costOf(from: Box, to: Box, direction: Direction) {
  const ahead = {
    left: from.x - (to.x + to.w),
    right: to.x - (from.x + from.w),
    up: from.y - (to.y + to.h),
    down: to.y - (from.y + from.h),
  }[direction];
  if (ahead < 0) return null;
  const sideways =
    direction === "left" || direction === "right"
      ? from.y + from.h / 2 - (to.y + to.h / 2)
      : from.x + from.w / 2 - (to.x + to.w / 2);
  return ahead + SIDEWAYS * Math.abs(sideways);
}
