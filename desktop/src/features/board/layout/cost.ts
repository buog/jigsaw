import type { Shape } from "@shared/arrangement";
import type { Placement } from "./types";

/** The window shape a board should fill well. */
const TARGET = { w: 1400, h: 760 };
/** How much it matters that the main flow runs left to right, and top to bottom. */
const READING_ORDER = 0.5;

/**
 * Lower is better: small boards waste the window, long and backward wires are hard to follow,
 * and so is a flow that jumps around. `order` is the parts in the order the main flow reaches them.
 */
export function costOf(board: Pick<Shape, "wires">, placement: Placement, order: string[]) {
  const scale = Math.min(TARGET.w / (placement.w + 40), TARGET.h / (placement.h + 40));
  let distance = 0;
  for (const wire of board.wires) {
    const from = placement.parts[wire.from];
    const to = placement.parts[wire.to];
    const dx = to.x - from.x;
    distance += Math.abs(dx) + Math.abs(to.y - from.y) + (dx < 0 ? 180 : 0);
  }
  let backward = 0;
  for (let i = 1; i < order.length; i++) {
    const [from, to] = [placement.parts[order[i - 1]], placement.parts[order[i]]];
    if (to.x < from.x || (to.x === from.x && to.y < from.y)) backward++;
  }
  return (
    1 / scale +
    distance / Math.max(1, board.wires.length) / 900 +
    (READING_ORDER * backward) / Math.max(1, order.length - 1)
  );
}
