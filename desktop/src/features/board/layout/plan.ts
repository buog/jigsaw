import type { Shape } from "@shared/arrangement";

/** One way to arrange a board: groups in lanes, left to right, and cards in columns inside each group. */
export type Plan = {
  order: string[];
  /** Whether the group at this position starts a new lane. */
  startsLane: boolean[];
  columns: Record<string, number>;
  cards: Record<string, string[]>;
};

export const cardsIn = ({ parts }: Shape, group: string) =>
  parts.filter((p) => p.group === group).map((p) => p.id);

/** A plan made for an earlier drawing of a board, with as little moved as possible to fit what is on it now. */
export function fitted(plan: Plan, board: Shape): Plan {
  const now = new Set(board.groups.map((g) => g.id));
  const lanes: string[][] = [];
  plan.order.forEach((group, i) => {
    if (!i || plan.startsLane[i]) lanes.push([]);
    if (now.has(group)) lanes[lanes.length - 1].push(group);
  });
  // A new group gets a lane of its own on the right.
  for (const { id } of board.groups) if (!plan.order.includes(id)) lanes.push([id]);
  const left = lanes.filter((lane) => lane.length);
  return {
    order: left.flat(),
    startsLane: left.flatMap((lane) => lane.map((_, i) => i === 0)),
    columns: Object.fromEntries(left.flat().map((group) => [group, plan.columns[group] ?? 1])),
    cards: Object.fromEntries(
      left.flat().map((group) => [group, fillGaps(plan.cards[group] ?? [], cardsIn(board, group))]),
    ),
  };
}

/** Puts new cards where others left, and then at the end. A gap that remains gets the last card, so only that moves. */
function fillGaps(before: string[], now: string[]) {
  const added = now.filter((id) => !before.includes(id));
  const cards = before.map((id) => (now.includes(id) ? id : added.shift()));
  while (cards.includes(undefined)) {
    const last = cards.pop();
    if (last) cards[cards.indexOf(undefined)] = last;
  }
  return [...(cards as string[]), ...added];
}
