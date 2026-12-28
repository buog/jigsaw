import type { Board } from "./board";

/** All that decides where things go on a board. */
export type Shape = {
  groups: { id: string }[];
  parts: { id: string; group: string }[];
  wires: { id: string; from: string; to: string }[];
  flows: { steps: { moves: { wire: string; back?: boolean }[] }[] }[];
};

/** Only the main flow has a say in it. */
const shapeOf = ({ groups, parts, wires, flows }: Board): Shape => ({
  groups: groups.map(({ id }) => ({ id })),
  parts: parts.map(({ id, group }) => ({ id, group })),
  wires: wires.map(({ id, from, to }) => ({ id, from, to })),
  flows: flows.slice(0, 1).map(({ steps }) => ({
    steps: steps.map(({ moves }) => ({ moves: moves.map(({ wire, back }) => ({ wire, back })) })),
  })),
});

/**
 * Has a new drawing keep the places people know from the one before it. It remembers what the board was like when it
 * was first arranged, unless hardly anything of that is left.
 */
export function keepPlaces(previous: Board, next: Board): Board {
  const first = previous.arrangedAs ?? shapeOf(previous);
  const groupOf = new Map(first.parts.map(({ id, group }) => [id, group]));
  const kept = next.parts.filter(({ id, group }) => groupOf.get(id) === group).length;
  const { arrangedAs: _, ...rest } = next;
  return kept * 2 < Math.max(first.parts.length, next.parts.length) ? rest : { ...rest, arrangedAs: first };
}
