import type { Shape } from "@shared/arrangement";
import type { Board, Flow, Step } from "@shared/board";
import type { FlowPair, Version } from "@shared/explanation";

type Move = Step["moves"][number];

/** The step at which each part first joins a flow, counted from 0. Parts it never reaches are left out. */
export function firstSteps(
  board: Pick<Shape, "wires">,
  flow: Shape["flows"][number] | undefined,
): Map<string, number> {
  const wires = new Map(board.wires.map((w) => [w.id, w]));
  const steps = new Map<string, number>();
  flow?.steps.forEach((step, i) => {
    for (const move of step.moves) {
      const wire = wires.get(move.wire);
      if (!wire) continue;
      const ends = move.back ? [wire.to, wire.from] : [wire.from, wire.to];
      for (const part of ends) if (!steps.has(part)) steps.set(part, i);
    }
  });
  return steps;
}

/** The part that sets off the main flow. Without a flow, the first part nothing leads to. */
export function startOf(board: Shape): string | undefined {
  const [first] = firstSteps(board, board.flows[0]).keys();
  return first ?? board.parts.find((p) => !board.wires.some((w) => w.to === p.id))?.id;
}

/** What happens in some parts: their share of every flow, down to what enters, moves in and leaves them. */
export function flowsThrough(board: Board, members: string[]): Flow[] {
  const wires = new Map(board.wires.map((w) => [w.id, w]));
  const endsOf = (move: Move) => {
    const wire = wires.get(move.wire);
    return wire ? [wire.from, wire.to] : [];
  };
  const passes = (move: Move) => endsOf(move).some((part) => members.includes(part));

  return board.flows.flatMap((flow) => {
    const steps = flow.steps.flatMap((step) => {
      const moves = step.moves.filter(passes);
      if (!moves.length) return [];
      const focus = [...new Set([...members, ...moves.flatMap(endsOf)])];
      // They wait for a number of moves, and some of those may be gone.
      const kept = <T extends { part: string; after: number }>(things: T[]) =>
        things
          .filter(({ part }) => focus.includes(part))
          .map((one) => ({ ...one, after: step.moves.slice(0, one.after).filter(passes).length }));
      return [{ ...step, focus, moves, lines: kept(step.lines), fills: kept(step.fills ?? []) }];
    });
    return steps.length ? [{ ...flow, steps }] : [];
  });
}

/** What a step shows on the board. Its text may be put differently where nothing else is. */
const shows = (step?: Step) =>
  step &&
  JSON.stringify([
    step.moves.map(({ wire, back, label }) => [wire, !!back, label]),
    step.lines.map(({ part, text }) => [part, text]),
    step.fills?.map(({ part, to }) => [part, to]) ?? [],
  ]);
/** The step to start from, so that nobody first watches what is the same before and now. */
export function firstDifferent(pair: FlowPair, version: Version) {
  const { steps } = pair[version];
  const other = pair[version === "now" ? "before" : "now"].steps;
  const first = steps.findIndex((step, i) => shows(step) !== shows(other[i]));
  // The other one goes on where this one stops.
  return first < 0 ? steps.length - 1 : first;
}

/** Whether a board still has every part and wire of a flow. */
export function fitsBoard(board: Board, flow: Flow) {
  const parts = new Set(board.parts.map((p) => p.id));
  const wires = new Set(board.wires.map((w) => w.id));
  return flow.steps.every(
    ({ focus, moves, fills = [] }) =>
      [...focus, ...fills.map(({ part }) => part)].every((id) => parts.has(id)) &&
      moves.every(({ wire }) => wires.has(wire)),
  );
}
