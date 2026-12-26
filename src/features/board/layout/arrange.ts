import type { Board, Part } from "@shared/board";
import { remember } from "@/lib/remember";
import { partsIn } from "../model";
import { firstSteps, startOf } from "../story/steps";
import {
  CARD_GAP,
  CARD_HEIGHT,
  CARD_WIDTH,
  COLUMN_GAP,
  GROUP_GAP,
  GROUP_HEADER,
  GROUP_PADDING,
  snapDown,
} from "./grid";
import type { Placement } from "./types";

/** The window shape a board should fill well. */
const TARGET = { w: 1400, h: 760 };
const TRIES = 24_000;
/** How much it matters that the main flow runs left to right, and top to bottom. */
const READING_ORDER = 0.5;

/** One way to arrange a board: groups in lanes, left to right, and cards in columns inside each group. */
type Plan = {
  order: string[];
  /** Whether the group at this position starts a new lane. */
  startsLane: boolean[];
  columns: Record<string, number>;
  cards: Record<string, string[]>;
};

/**
 * Finds an arrangement that fills the window and keeps connected parts close.
 * The part where the main flow starts is always at the top left.
 * Simulated annealing with a fixed seed, so the same board always gets the same picture. It is slow enough to
 * notice, so the answer is remembered.
 */
export const arrange = remember((board: Board): Placement => {
  const random = seededRandom(7);
  const groups = board.groups.map((g) => g.id);
  const order = [...firstSteps(board, board.flows[0]).keys()];
  const start = board.parts.find((p) => p.id === startOf(board));
  let plan = startingAt(start, firstPlan(board));
  let placement = place(plan);
  let cost = costOf(board, placement, order);
  let best = { placement, cost };

  for (let i = 0; i < TRIES; i++) {
    const nextPlan = startingAt(start, mutate(plan, groups, random));
    placement = place(nextPlan);
    const nextCost = costOf(board, placement, order);
    const heat = 0.12 * (1 - i / TRIES) + 0.0005;
    if (nextCost < cost || random() < Math.exp((cost - nextCost) / heat)) {
      plan = nextPlan;
      cost = nextCost;
      if (cost < best.cost) best = { placement, cost };
    }
  }
  return best.placement;
});

function firstPlan(board: Board): Plan {
  const order = board.groups.map((g) => g.id);
  return {
    order,
    startsLane: order.map(() => true),
    columns: Object.fromEntries(order.map((g) => [g, 1])),
    cards: Object.fromEntries(order.map((g) => [g, partsIn(board, g).map((p) => p.id)])),
  };
}

/** Puts a part first in its group, and its group first on the board. */
function startingAt(start: Part | undefined, plan: Plan): Plan {
  if (!start) return plan;
  const { id, group } = start;
  return {
    ...plan,
    order: toFront(plan.order, group),
    cards: { ...plan.cards, [group]: toFront(plan.cards[group], id) },
  };
}
const toFront = (list: string[], first: string) =>
  list[0] === first ? list : [first, ...list.filter((id) => id !== first)];

/** Changes one thing about a plan. */
function mutate(plan: Plan, groups: string[], random: () => number): Plan {
  const pick = (length: number) => Math.floor(random() * length);
  const swapped = <T>(list: T[]) => {
    const next = [...list];
    const [a, b] = [pick(list.length), pick(list.length)];
    [next[a], next[b]] = [next[b], next[a]];
    return next;
  };
  const kind = random();
  const group = groups[pick(groups.length)];
  if (kind < 0.2) return { ...plan, order: swapped(plan.order) };
  if (kind < 0.4) {
    const at = pick(plan.order.length);
    return { ...plan, startsLane: plan.startsLane.map((starts, i) => (i === at ? !starts : starts)) };
  }
  if (kind < 0.6) return { ...plan, columns: { ...plan.columns, [group]: 1 + pick(3) } };
  return { ...plan, cards: { ...plan.cards, [group]: swapped(plan.cards[group]) } };
}

/**
 * Lower is better: small boards waste the window, long and backward wires are hard to follow,
 * and so is a flow that jumps around. `order` is the parts in the order the main flow reaches them.
 */
function costOf(board: Board, placement: Placement, order: string[]) {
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

/** Turns a plan into positions. */
function place(plan: Plan): Placement {
  const lanes: string[][] = [];
  plan.order.forEach((group, i) => {
    if (!i || plan.startsLane[i]) lanes.push([]);
    lanes[lanes.length - 1].push(group);
  });

  const columnsOf = (group: string) => Math.min(plan.columns[group], plan.cards[group].length);
  const rowsOf = (group: string) => Math.ceil(plan.cards[group].length / columnsOf(group));
  const widthOf = (group: string) =>
    columnsOf(group) * (CARD_WIDTH + COLUMN_GAP) - COLUMN_GAP + 2 * GROUP_PADDING;
  const heightOf = (group: string) =>
    rowsOf(group) * (CARD_HEIGHT + CARD_GAP) - CARD_GAP + GROUP_HEADER + GROUP_PADDING;

  const laneHeights = lanes.map((lane) => lane.reduce((sum, g) => sum + heightOf(g) + GROUP_GAP, -GROUP_GAP));
  const height = Math.max(...laneHeights);
  const placement: Placement = { x: 0, y: 0, w: 0, h: height, groups: {}, parts: {} };

  let x = 0;
  lanes.forEach((lane, laneIndex) => {
    const width = Math.max(...lane.map(widthOf));
    let spare = height - laneHeights[laneIndex];
    let y = 0;
    lane.forEach((group, i) => {
      // Shorter lanes stretch their groups, so every lane ends on the same line.
      const isLast = i === lane.length - 1;
      const extra = isLast ? spare : snapDown(spare / (lane.length - i));
      spare -= extra;
      const box = { x, y, w: width, h: heightOf(group) + extra };
      placement.groups[group] = box;
      const left = x + GROUP_PADDING + snapDown((width - widthOf(group)) / 2);
      const columns = columnsOf(group);
      plan.cards[group].forEach((part, n) => {
        // Short columns spread out, up to a point, so they do not leave a hole.
        const cards = Math.ceil((plan.cards[group].length - (n % columns)) / columns);
        const room = box.h - GROUP_HEADER - GROUP_PADDING - cards * (CARD_HEIGHT + CARD_GAP) + CARD_GAP;
        const spread = cards > 1 ? Math.min(CARD_GAP, snapDown(room / (cards - 1))) : 0;
        placement.parts[part] = {
          x: left + (n % columns) * (CARD_WIDTH + COLUMN_GAP),
          y: y + GROUP_HEADER + Math.floor(n / columns) * (CARD_HEIGHT + CARD_GAP + spread),
          w: CARD_WIDTH,
          h: CARD_HEIGHT,
        };
      });
      y += box.h + GROUP_GAP;
    });
    x += width + GROUP_GAP;
  });
  placement.w = x - GROUP_GAP;
  return placement;
}

function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
