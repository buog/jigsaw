import { describe, expect, it } from "vitest";
import type { Step } from "@shared/board";
import { layoutBoard } from "@/features/board/layout";
import { wirePath } from "@/features/board/canvas/wire-path";
import { activeParts, beatAt, buildTimeline, levelAt } from "@/features/board/story/timeline";
import { firstSteps } from "@/features/board/story/steps";
import { board } from "./fixtures";

const { wires } = layoutBoard(board);
const paths = Object.fromEntries(Object.entries(wires).map(([id, corners]) => [id, wirePath(corners)]));
const timeline = buildTimeline(board.flows[0], { wires: board.wires, paths });

it("runs beats one after another, with every move inside its beat", () => {
  expect(timeline[1].start).toBe(timeline[0].end);
  for (const beat of timeline)
    for (const m of beat.moves) expect(m.start >= beat.start && m.end <= beat.end).toBe(true);
  expect(beatAt(timeline, timeline[0].end)).toBe(1);
  expect(beatAt(timeline, 1e9)).toBe(1);
});
it("moves right away, and stays on a step until it can be read", () => {
  const wordy = { ...board.flows[0].steps[0], text: "word ".repeat(40) };
  const flow = { ...board.flows[0], steps: [wordy, board.flows[0].steps[1]] };
  const [long, short] = buildTimeline(flow, { wires: board.wires, paths });
  for (const step of [long, short]) expect(step.moves[0].start - step.start).toBeLessThan(0.5);
  expect(long.end - long.start).toBeGreaterThan(10);
  expect(short.end - short.start).toBeLessThan(6);
});
it("shows a status line only after the move that caused it", () => {
  expect(timeline[0].lines[0].at).toBeGreaterThan(timeline[0].moves[0].end);
});
it("swaps sender and receiver for replies", () => {
  const [move] = timeline[1].moves;
  expect([move.from, move.to]).toEqual(["db", "api"]);
  expect(activeParts(timeline[1], move.start)).toEqual(new Set(["db"]));
});
it("numbers each part by the step where it first joins in", () => {
  expect([...firstSteps(board, board.flows[0])]).toEqual([
    ["web", 0],
    ["api", 0],
    ["db", 1],
  ]);
  expect(firstSteps(board, undefined).size).toBe(0);
});

describe("levels", () => {
  const [order, save] = board.flows[0].steps;
  const inBoxes = (steps: Step[]) =>
    buildTimeline({ ...board.flows[0], steps }, { wires: board.wires, paths });
  const fill = { part: "api", what: "waiting", to: 4, after: 1, limit: 6 };

  it("fills a part one box at a time, as things arrive", () => {
    const batch = { ...order, moves: [{ ...order.moves[0], count: 4 }], fills: [fill] };
    const [beat] = inBoxes([batch, save]);
    const [move] = beat.moves;
    const [level] = beat.levels;
    expect(move).toMatchObject({ boxed: true });
    expect(move.leaves).toHaveLength(4);
    expect(level.changes.map(({ to }) => to)).toEqual([1, 2, 3, 4]);
    expect(levelAt(level, move.start)).toBe(0);
    expect(levelAt(level, move.end + 0.01)).toBe(4);
    expect(level.changes[0].at).toBeLessThan(move.end);
    expect(beat.end).toBeGreaterThan(move.end);
  });
  it("keeps what is there until a later step takes it out, as it leaves", () => {
    const start = { ...order, fills: [{ ...fill, to: 3, after: 0 }] };
    const out = { ...order, moves: [{ ...order.moves[0], back: true }], fills: [{ ...fill, to: 1 }] };
    const [first, second, third] = inBoxes([start, save, out]);
    expect(levelAt(first.levels[0], first.start)).toBe(3);
    expect(second.levels[0]).toMatchObject({ before: 3, changes: [], most: 3 });
    expect(levelAt(third.levels[0], third.moves[0].start + 0.2)).toBeLessThan(3);
    expect(levelAt(third.levels[0])).toBe(1);
  });
  it("shows no boxes where the amount explains nothing", () => {
    const saved = { part: "api", what: "saved", to: 3, after: 0 };
    const [first, second] = inBoxes([
      { ...order, fills: [saved] },
      { ...order, fills: [{ ...saved, to: 4, after: 1 }] },
    ]);
    expect([...first.levels, ...second.levels]).toEqual([]);
    expect(second.moves[0].boxed).toBe(false);
  });
  it("brings more boxes than there are packets, and starts things at the same time", () => {
    const both = {
      ...order,
      moves: [order.moves[0], { ...save.moves[0], together: true }],
      fills: [{ ...fill, to: 5 }],
    };
    const [beat] = inBoxes([both, save]);
    expect(beat.moves[1].start).toBe(beat.moves[0].start);
    expect(beat.levels[0].changes.map(({ to }) => to)).toEqual([1, 2, 3, 4, 5]);
    const times = beat.levels[0].changes.map(({ at }) => at);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });
});
