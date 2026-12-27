import { expect, it } from "vitest";
import { boardReducer, INITIAL_STATE, initialState, type BoardAction } from "@/features/board/board-state";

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
it("shows the chat in place of a part, but beside a flow of the whole board", () => {
  const chatting = run({ type: "select", part: "api" }, { type: "showChat" });
  expect(chatting).toMatchObject({ selected: null, chatting: true });
  expect(boardReducer(chatting, { type: "closeChat" })).toEqual(INITIAL_STATE);
  const part = run({ type: "chooseFlow", flow: 1 }, { type: "select", part: "api" });
  expect(boardReducer(part, { type: "showChat" })).toMatchObject({ selected: null, telling: true, flow: 1 });
});
it("moves within a flow without changing whether it plays", () => {
  const told = run({ type: "chooseFlow", flow: 1 });
  expect(boardReducer(told, { type: "goTo", step: 1 })).toMatchObject({ step: 1, playing: true });
  const paused = boardReducer(told, { type: "togglePlay" });
  expect(boardReducer(paused, { type: "goTo", step: 1 })).toMatchObject({ step: 1, playing: false });
});
it("goes back to the chat after looking at a part from it", () => {
  const part = run({ type: "showChat" }, { type: "select", part: "api" });
  expect(boardReducer(part, { type: "clearSelection" })).toEqual({ ...INITIAL_STATE, chatting: true });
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
  const deep = run({ type: "showChat" }, { type: "select", part: "db" });
  expect(boardReducer(deep, { type: "showBoard" })).toEqual(INITIAL_STATE);
});
