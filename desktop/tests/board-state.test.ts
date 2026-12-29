import { expect, it } from "vitest";
import { boardReducer, INITIAL_STATE, initialState, type BoardAction } from "@/features/board/board-state";
import { board } from "./fixtures";

const run = (...actions: BoardAction[]) => actions.reduce(boardReducer, INITIAL_STATE);

it("pauses a story when a part is selected, and carries on from there", () => {
  const paused = run(
    { type: "chooseFlow", flow: 1 },
    { type: "stepped", step: 2 },
    { type: "select", part: "api" },
  );
  expect(paused).toMatchObject({ playing: false, selected: "api", step: 2 });
  expect(boardReducer(paused, { type: "togglePlay" })).toMatchObject({
    playing: true,
    selected: null,
    step: 2,
    flow: 1,
    telling: true,
  });
});
it("stays on the last step when a flow ends, until the flows are closed", () => {
  const told = run({ type: "chooseFlow", flow: 0 }, { type: "stepped", step: 3 });
  expect(told).toMatchObject({ telling: true, playing: true, step: 3 });
  expect(boardReducer(told, { type: "stopTelling" })).toEqual(INITIAL_STATE);
  expect(boardReducer(told, { type: "ended" })).toEqual({ ...told, playing: false });
  expect(boardReducer(told, { type: "chooseFlow", flow: 1 })).toMatchObject({
    flow: 1,
    telling: true,
    step: 0,
  });
});
it("leaves nothing highlighted after a part is closed", () => {
  expect(run({ type: "select", part: "api" }, { type: "clearSelection" })).toEqual(INITIAL_STATE);
});
it("can open with a part already open", () => {
  expect(initialState("api")).toEqual(run({ type: "select", part: "api" }));
  expect(initialState()).toEqual(INITIAL_STATE);
});
it("moves within a flow without changing whether it plays", () => {
  const told = run({ type: "chooseFlow", flow: 1 });
  expect(boardReducer(told, { type: "goTo", step: 1 })).toMatchObject({ step: 1, playing: true });
  const paused = boardReducer(told, { type: "togglePlay" });
  expect(boardReducer(paused, { type: "goTo", step: 1 })).toMatchObject({ step: 1, playing: false });
});
it("keeps a part open while its own flow is told", () => {
  const told = run({ type: "select", part: "api" }, { type: "choosePartFlow", flow: 1, part: "api" });
  expect(told).toMatchObject({ within: "api", selected: "api", highlighted: [], flow: 1, playing: true });
  expect(boardReducer(told, { type: "togglePlay" })).toMatchObject({ selected: "api", playing: false });
  expect(boardReducer(told, { type: "goTo", step: 1 })).toMatchObject({ selected: "api", step: 1 });
  expect(boardReducer(told, { type: "stopTelling" })).toEqual(run({ type: "select", part: "api" }));
  expect(boardReducer(told, { type: "clearSelection" })).toEqual(INITIAL_STATE);
  expect(boardReducer(told, { type: "select", part: "db" })).toEqual(run({ type: "select", part: "db" }));
});
it("leaves everything for the whole board", () => {
  const deep = run({ type: "chooseFlow", flow: 0 }, { type: "select", part: "db" });
  expect(boardReducer(deep, { type: "showBoard" })).toEqual(INITIAL_STATE);
});
it("lights up a group until something else is looked at", () => {
  const group: BoardAction = { type: "selectGroup", group: "back", parts: ["api", "jobs"] };
  expect(run({ type: "select", part: "db" }, group)).toMatchObject({
    group: "back",
    selected: null,
    highlighted: ["api", "jobs"],
  });
  for (const next of [
    { type: "select", part: "api" },
    { type: "highlight", parts: ["api"] },
    { type: "compare", change: "abc", parts: ["api"] },
    { type: "chooseFlow", flow: 0 },
    { type: "clearSelection" },
  ] satisfies BoardAction[])
    expect(run(group, next).group, next.type).toBeNull();
});
it("keeps the open part while an answer points at others", () => {
  const pointed = run({ type: "select", part: "api" }, { type: "highlight", parts: ["db"] });
  expect(pointed).toMatchObject({ selected: "api", highlighted: ["db"] });
});

it("shows a change until something else is looked at", () => {
  const open = boardReducer(INITIAL_STATE, { type: "compare", change: "abc", parts: ["web"] });
  expect(open).toMatchObject({ change: "abc", highlighted: ["web"], selected: null });
  expect(boardReducer(open, { type: "select", part: "web" }).change).toBeNull();
  expect(boardReducer(open, { type: "highlight", parts: ["web"] }).change).toBeNull();
  expect(boardReducer(open, { type: "clearSelection" })).toMatchObject({ change: null, highlighted: [] });
  expect(boardReducer(open, { type: "chooseFlow", flow: 0 }).change).toBeNull();
});
it("tells a flow from the chat in place of the board's own, and forgets it afterwards", () => {
  const flow = board.flows[0];
  const told = run({ type: "chooseFlow", flow: 0 }, { type: "stepped", step: 1 }, { type: "showFlow", flow });
  expect(told).toMatchObject({ shown: flow, telling: true, playing: true, step: 0 });
  expect(boardReducer(told, { type: "stopTelling" })).toMatchObject({ shown: null, telling: false });
  expect(boardReducer(told, { type: "chooseFlow", flow: 0 }).shown).toBeNull();
});
