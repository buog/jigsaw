import { describe, expect, it } from "vitest";
import { partsIn } from "@/features/board/model";
import { firstDifferent, flowsThrough } from "@/features/board/story/steps";
import type { Step } from "@shared/board";
import { board } from "./fixtures";

const idsIn = (group: string) => partsIn(board, group).map((p) => p.id);

describe("flowsThrough", () => {
  it("keeps only the steps where something enters, moves in or leaves some parts", () => {
    const titles = (group: string) =>
      flowsThrough(board, idsIn(group)).map((f) => [f.title, ...f.steps.map((s) => s.title)]);
    expect(titles("back")).toEqual([["Buy", "Order", "Save"]]);
    expect(titles("data")).toEqual([["Buy", "Save"]]);
  });

  it("drops the moves elsewhere, and lines still wait for the right one", () => {
    const [order, save] = board.flows[0].steps;
    const both = {
      ...order,
      moves: [...order.moves, ...save.moves],
      lines: [
        { part: "db", text: "saved", after: 2 },
        { part: "web", text: "sent", after: 1 },
      ],
    };
    const [flow] = flowsThrough({ ...board, flows: [{ ...board.flows[0], steps: [both] }] }, idsIn("data"));
    expect(flow.steps[0].moves.map((m) => m.wire)).toEqual(["save"]);
    expect(flow.steps[0].lines).toEqual([{ part: "db", text: "saved", after: 1 }]);
    expect(flow.steps[0].focus).toEqual(["db", "cache", "api"]);
  });

  it("follows a single part", () => {
    const [flow] = flowsThrough(board, ["db"]);
    expect(flow.steps.map((s) => s.title)).toEqual(["Save"]);
    expect(flowsThrough(board, ["mail"])).toEqual([]);
  });

  it("has nothing for parts no flow reaches", () => {
    expect(flowsThrough({ ...board, flows: [] }, idsIn("data"))).toEqual([]);
  });
});
it("starts a change at the first step that shows something else", () => {
  const [flow] = board.flows;
  const step = (text: string, label: string) => ({
    ...flow.steps[0],
    text,
    moves: [{ wire: "order", label }],
  });
  const pair = (before: Step[], now: Step[]) => ({
    before: { ...flow, steps: before },
    now: { ...flow, steps: now },
  });
  const [a, b, c] = [step("One", "a"), step("Two", "b"), step("Three", "c")];
  expect(firstDifferent(pair([a, b], [a, c, b]), "before")).toBe(1);
  expect(firstDifferent(pair([a, b], [a, c, b]), "now")).toBe(1);
  expect(firstDifferent(pair([a], [c]), "now")).toBe(0);
  // Other words for the same thing are no difference.
  expect(firstDifferent(pair([a, b], [step("Uno", "a"), c]), "now")).toBe(1);
  // One goes on where the other stops.
  expect(firstDifferent(pair([a, b], [a, b, c]), "before")).toBe(1);
  expect(firstDifferent(pair([a, b], [a, b, c]), "now")).toBe(2);
});
