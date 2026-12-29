import { expect, it } from "vitest";
import { layoutBoard } from "@/features/board/layout";
import { wirePath } from "@/features/board/canvas/wire-path";
import { activeParts, beatAt, buildTimeline } from "@/features/board/story/timeline";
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
