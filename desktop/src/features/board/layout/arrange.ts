import type { Board, Part } from "@shared/board";
import { remember } from "@/lib/remember";
import { partsIn } from "../model";
import { firstSteps, startOf } from "../story/steps";
import { anneal, swapped } from "./anneal";
import { arrangeTables } from "./arrange-tables";
import { costOf } from "./cost";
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
 * It is slow enough to notice, so the answer is remembered.
 */
export const arrange = remember((board: Board): Placement => {
  if (board.map) return arrangeTables(board);
  const groups = board.groups.map((g) => g.id);
  const order = [...firstSteps(board, board.flows[0]).keys()];
  const start = board.parts.find((p) => p.id === startOf(board));
  return anneal<Plan>({
    first: startingAt(start, firstPlan(board)),
    mutate: (plan, random) => startingAt(start, mutate(plan, groups, random)),
    place,
    cost: (placement) => costOf(board, placement, order),
  });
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
  const kind = random();
  const group = groups[pick(groups.length)];
  if (kind < 0.2) return { ...plan, order: swapped(plan.order, random) };
  if (kind < 0.4) {
    const at = pick(plan.order.length);
    return { ...plan, startsLane: plan.startsLane.map((starts, i) => (i === at ? !starts : starts)) };
  }
  if (kind < 0.6) return { ...plan, columns: { ...plan.columns, [group]: 1 + pick(3) } };
  return { ...plan, cards: { ...plan.cards, [group]: swapped(plan.cards[group], random) } };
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
