import { describe, expect, it } from "vitest";
import { flowsThrough } from "@/features/board/story/steps";
import { board } from "./fixtures";

describe("flowsThrough", () => {
  it("keeps only the steps where something enters, moves in or leaves the group", () => {
    const titles = (group: string) =>
      flowsThrough(board, group).map((f) => [f.title, ...f.steps.map((s) => s.title)]);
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
    const [flow] = flowsThrough({ ...board, flows: [{ ...board.flows[0], steps: [both] }] }, "data");
    expect(flow.steps[0].moves.map((m) => m.wire)).toEqual(["save"]);
    expect(flow.steps[0].lines).toEqual([{ part: "db", text: "saved", after: 1 }]);
    expect(flow.steps[0].focus).toEqual(["db", "cache", "api"]);
  });

  it("has nothing for a group no flow reaches", () => {
    expect(flowsThrough({ ...board, flows: [] }, "data")).toEqual([]);
  });
});
