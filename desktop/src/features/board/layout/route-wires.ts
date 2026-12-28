import type { Board, Wire } from "@shared/board";
import type { Box, Point } from "@/lib/geometry";
import { GRID, GROUP_PADDING } from "./grid";
import type { Placement } from "./types";

/** Empty cells around the board, so wires can go around the outside. */
const MARGIN = 4;
const TITLE_CHAR_WIDTH = 8;

/** What each kind of step costs. Higher means a wire avoids it more. */
const COST = {
  turn: 5,
  besideCard: 1.2,
  groupEdge: 1.5,
  groupHeader: 3,
  groupTitle: 30,
  sharedLane: 9,
  crossing: 1.5,
  sharedPort: 14,
  leaveVertically: 3,
};

const RIGHT = 0;
const DOWN = 1;
const LEFT = 2;
const UP = 3;
const STEPS: Point[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const HORIZONTAL = 0;
const VERTICAL = 1;

type Rect = { x0: number; y0: number; x1: number; y1: number };
const toCell = (value: number) => Math.round(value / GRID) + MARGIN;
const toRect = (b: Box): Rect => ({
  x0: toCell(b.x),
  y0: toCell(b.y),
  x1: toCell(b.x + b.w),
  y1: toCell(b.y + b.h),
});

/**
 * Draws every wire as the cheapest path on the grid: few bends, never through a card,
 * and out of lanes other wires already use. A wire with no possible path is left out.
 */
export function routeWires(board: Board, placement: Placement): Record<string, Point[]> {
  const router = new WireRouter(board, placement);
  const reach = (w: Wire) => {
    const from = placement.parts[w.from];
    const to = placement.parts[w.to];
    return Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
  };
  // Short wires first: they have the fewest ways to go.
  const routed = [...board.wires]
    .sort((a, b) => reach(a) - reach(b))
    .flatMap((wire) => {
      const path = router.route(wire.from, wire.to);
      return path ? [[wire.id, path] as const] : [];
    });
  return Object.fromEntries(routed);
}

class WireRouter {
  private readonly width: number;
  private readonly height: number;
  /** Which card covers each cell, or -1. */
  private readonly card: Int16Array;
  private readonly terrain: Float32Array;
  /** How many wires already run through each cell, by axis. */
  private readonly traffic: [Uint8Array, Uint8Array];
  private readonly rects: Rect[];
  private readonly indexOf: Map<string, number>;

  constructor(board: Board, placement: Placement) {
    this.width = Math.round(placement.w / GRID) + 2 * MARGIN + 1;
    this.height = Math.round(placement.h / GRID) + 2 * MARGIN + 1;
    const cells = this.width * this.height;
    this.card = new Int16Array(cells).fill(-1);
    this.terrain = new Float32Array(cells);
    this.traffic = [new Uint8Array(cells), new Uint8Array(cells)];
    this.indexOf = new Map(board.parts.map((p, i) => [p.id, i]));
    this.rects = board.parts.map((p) => toRect(placement.parts[p.id]));
    this.rects.forEach((rect, i) => this.addCard(rect, i));
    for (const g of board.groups) this.addGroup(placement.groups[g.id], g.label);
  }

  route(from: string, to: string): Point[] | null {
    const path = this.search(this.indexOf.get(from)!, this.indexOf.get(to)!);
    if (!path) return null;
    this.occupy(path);
    return corners(path).map(([x, y]) => [(x - MARGIN) * GRID, (y - MARGIN) * GRID]);
  }

  private cell(x: number, y: number) {
    return y * this.width + x;
  }
  private contains(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private addCard({ x0, y0, x1, y1 }: Rect, index: number) {
    for (let y = y0 - 1; y <= y1 + 1; y++)
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        if (!this.contains(x, y)) continue;
        const covered = x >= x0 && x <= x1 && y >= y0 && y <= y1;
        if (covered) this.card[this.cell(x, y)] = index;
        else this.terrain[this.cell(x, y)] += COST.besideCard;
      }
  }

  private addGroup(box: Box, label: string) {
    const { x0, y0, x1, y1 } = toRect(box);
    const titleEnd = toCell(box.x + GROUP_PADDING + label.length * TITLE_CHAR_WIDTH);
    for (let x = x0; x <= x1; x++) {
      this.terrain[this.cell(x, y0)] += COST.groupEdge;
      this.terrain[this.cell(x, y1)] += COST.groupEdge;
      const header = x > x0 && x <= titleEnd ? COST.groupTitle : COST.groupHeader;
      for (const row of [1, 2]) this.terrain[this.cell(x, y0 + row)] += header;
    }
    for (let y = y0; y <= y1; y++) {
      this.terrain[this.cell(x0, y)] += COST.groupEdge;
      this.terrain[this.cell(x1, y)] += COST.groupEdge;
    }
  }

  /** Dijkstra over (cell, direction), so that turning can cost something. */
  private search(from: number, to: number): Point[] | null {
    const states = this.width * this.height * 4;
    const costs = new Float32Array(states).fill(Infinity);
    const previous = new Int32Array(states).fill(-1);
    const queue = new BucketQueue();
    const visit = (state: number, cost: number, back: number) => {
      if (cost >= costs[state]) return;
      costs[state] = cost;
      previous[state] = back;
      queue.push(state, cost);
    };

    for (const { x, y, direction, cost } of this.exits(this.rects[from]))
      visit(this.cell(x, y) * 4 + direction, cost, -1);

    for (let state = queue.pop(costs); state !== undefined; state = queue.pop(costs)) {
      const cell = state >> 2;
      const heading = state & 3;
      if (this.card[cell] === to) return this.trace(state, previous);
      const x = cell % this.width;
      const y = (cell - x) / this.width;
      const leaving = this.card[cell] === from;
      for (let direction = 0; direction < 4; direction++) {
        const reverses = direction === (heading + 2) % 4;
        if (reverses || (leaving && direction !== heading)) continue;
        const nx = x + STEPS[direction][0];
        const ny = y + STEPS[direction][1];
        if (!this.contains(nx, ny)) continue;
        const cost = this.stepCost(nx, ny, direction, direction !== heading, to);
        if (cost < Infinity) visit(this.cell(nx, ny) * 4 + direction, costs[state] + cost, state);
      }
    }
    return null;
  }

  /** Places a wire may leave a card: any side, away from the corners. */
  private *exits({ x0, y0, x1, y1 }: Rect) {
    const shared = (x: number, y: number, axis: number) =>
      this.traffic[axis][this.cell(x, y)] * COST.sharedPort;
    for (let x = x0 + 2; x <= x1 - 2; x++) {
      yield { x, y: y0, direction: UP, cost: COST.leaveVertically + shared(x, y0, VERTICAL) };
      yield { x, y: y1, direction: DOWN, cost: COST.leaveVertically + shared(x, y1, VERTICAL) };
    }
    for (let y = y0 + 1; y <= y1 - 1; y++) {
      yield { x: x0, y, direction: LEFT, cost: 1 + shared(x0, y, HORIZONTAL) };
      yield { x: x1, y, direction: RIGHT, cost: shared(x1, y, HORIZONTAL) };
    }
  }

  private stepCost(x: number, y: number, direction: number, turns: boolean, target: number) {
    const cell = this.cell(x, y);
    const card = this.card[cell];
    const axis = direction % 2;
    if (card === target) {
      const { x0, y0, x1, y1 } = this.rects[target];
      const awayFromCorner = axis === HORIZONTAL ? y > y0 && y < y1 : x > x0 + 1 && x < x1 - 1;
      return awayFromCorner ? 1 + this.traffic[axis][cell] * COST.sharedPort : Infinity;
    }
    if (card >= 0) return Infinity;
    return (
      1 +
      this.terrain[cell] +
      this.traffic[axis][cell] * COST.sharedLane +
      this.traffic[1 - axis][cell] * COST.crossing +
      (turns ? COST.turn : 0)
    );
  }

  private trace(state: number, previous: Int32Array): Point[] {
    const path: Point[] = [];
    for (let s = state; s >= 0; s = previous[s]) {
      const cell = s >> 2;
      path.push([cell % this.width, Math.floor(cell / this.width)]);
    }
    return path.reverse();
  }

  private occupy(path: Point[]) {
    path.forEach(([x, y], i) => {
      const before = path[Math.max(0, i - 1)];
      const after = path[Math.min(path.length - 1, i + 1)];
      if (before[0] !== after[0]) this.traffic[HORIZONTAL][this.cell(x, y)]++;
      if (before[1] !== after[1]) this.traffic[VERTICAL][this.cell(x, y)]++;
    });
  }
}

const corners = (path: Point[]) =>
  path.filter((_, i) => {
    if (i === 0 || i === path.length - 1) return true;
    const [before, after] = [path[i - 1], path[i + 1]];
    return before[0] !== after[0] && before[1] !== after[1];
  });

/** A priority queue for small, evenly spread costs: one list per half unit of cost. */
class BucketQueue {
  private readonly buckets: number[][] = [];
  private bucket = 0;
  private next = 0;

  push(state: number, cost: number) {
    (this.buckets[Math.floor(cost * 2)] ??= []).push(state);
  }

  /** The cheapest state still at the cost it was queued with. */
  pop(costs: Float32Array): number | undefined {
    for (; this.bucket < this.buckets.length; this.bucket++, this.next = 0) {
      const states = this.buckets[this.bucket] ?? [];
      while (this.next < states.length) {
        const state = states[this.next++];
        if (Math.floor(costs[state] * 2) === this.bucket) return state;
      }
    }
    return undefined;
  }
}
