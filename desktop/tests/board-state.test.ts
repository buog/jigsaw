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
    { type: "compare", change: "abc", parts: ["api"] },
    { type: "chooseFlow", flow: 0 },
    { type: "clearSelection" },
  ] satisfies BoardAction[])
    expect(run(group, next).group, next.type).toBeNull();
  // An answer may point at parts of it, and the chat is still about the group.
  expect(run(group, { type: "highlight", parts: ["api"] })).toMatchObject({
    group: "back",
    highlighted: ["api"],
  });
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
it("tells a change as it was and as it is, and then shows the change again", () => {
  const [flow] = board.flows;
  const pair = { before: { ...flow, id: "before" }, now: { ...flow, id: "now" } };
  const open: BoardAction = { type: "compare", change: "abc", parts: ["web"] };
  const told = run(open, { type: "comparePair", change: "abc", pair });
  expect(told).toMatchObject({ change: "abc", telling: true, playing: true, highlighted: [] });
  expect(told.compared?.version).toBe("before");
  const later = [{ type: "stepped", step: 1 }, { type: "ended" }, { type: "showVersion", version: "now" }];
  const now = (later as BoardAction[]).reduce(boardReducer, told);
  expect(now).toMatchObject({ change: "abc", playing: true, compared: { version: "now" } });
  expect(boardReducer(now, { type: "goTo", step: 1 })).toMatchObject({ change: "abc", step: 1 });
  expect(boardReducer(now, { type: "stopTelling" })).toEqual(run(open));
  // Both start where they differ, and the steps before that are still there.
  const other = { ...flow.steps[1], lines: [{ part: "api", text: "waiting", after: 0 }] };
  const longer = { ...pair, now: { ...flow, steps: [flow.steps[0], other] } };
  const differs = run(open, { type: "comparePair", change: "abc", pair: longer });
  expect(differs.step).toBe(1);
  expect(boardReducer(differs, { type: "showVersion", version: "now" }).step).toBe(1);
  expect(boardReducer(differs, { type: "goTo", step: 0 }).step).toBe(0);
  // Started again while it plays, it still knows what stood out.
  const again = boardReducer(now, { type: "comparePair", change: "abc", pair });
  expect(boardReducer(again, { type: "stopTelling" })).toEqual(run(open));
  for (const next of [
    { type: "select", part: "api" },
    { type: "chooseFlow", flow: 0 },
    { type: "showFlow", flow },
    { type: "showBoard" },
    { type: "compare", change: "def", parts: [] },
  ] satisfies BoardAction[])
    expect(boardReducer(now, next).compared, next.type).toBeNull();
  // It took a while, and the person has moved on.
  expect(run({ ...open, change: "def" }, { type: "comparePair", change: "abc", pair }).compared).toBeNull();
});
