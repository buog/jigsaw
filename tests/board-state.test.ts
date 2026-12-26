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
it("can open with a part already selected", () => {
  expect(initialState("api")).toEqual(run({ type: "select", part: "api" }));
  expect(initialState(null)).toEqual(INITIAL_STATE);
});
it("tells the flows of one group until it is clicked again", () => {
  const opened = run({ type: "chooseFlow", flow: 2 }, { type: "toggleGroup", group: "data" });
  expect(opened).toMatchObject({ group: "data", flow: 0, telling: true, playing: true, step: 0 });
  expect(boardReducer(opened, { type: "toggleGroup", group: "back" })).toMatchObject({
    group: "back",
    telling: true,
  });
  const second = boardReducer(opened, { type: "chooseFlow", flow: 1 });
  expect(second).toMatchObject({ group: "data", flow: 1 });
  expect(boardReducer(second, { type: "toggleGroup", group: "data" })).toEqual(INITIAL_STATE);
  expect(boardReducer(second, { type: "stopTelling" })).toEqual(INITIAL_STATE);
});
it("starts a flow of the whole board while a group is being told", () => {
  const group = run({ type: "toggleGroup", group: "data" });
  expect(boardReducer(group, { type: "chooseFlow", flow: 2, group: null })).toMatchObject({
    group: null,
    flow: 2,
  });
  expect(boardReducer(group, { type: "goTo", step: 1 })).toMatchObject({
    group: "data",
    step: 1,
    playing: true,
  });
  const paused = boardReducer(group, { type: "togglePlay" });
  expect(boardReducer(paused, { type: "goTo", step: 1 })).toMatchObject({ step: 1, playing: false });
});
it("goes back to the group after looking at a part in it", () => {
  const part = run({ type: "toggleGroup", group: "data" }, { type: "select", part: "db" });
  expect(boardReducer(part, { type: "clearSelection" })).toMatchObject({ selected: null, group: "data" });
});
it("shows the chat in place of a part or group, but beside a flow of the whole board", () => {
  const group = run({ type: "toggleGroup", group: "data" });
  const chatting = boardReducer(group, { type: "showChat" });
  expect(chatting).toEqual({ ...INITIAL_STATE, chatting: true });
  expect(boardReducer(chatting, { type: "closeChat" })).toEqual(INITIAL_STATE);
  const part = run({ type: "chooseFlow", flow: 1 }, { type: "select", part: "api" });
  expect(boardReducer(part, { type: "showChat" })).toMatchObject({ selected: null, telling: true, flow: 1 });
});
it("goes back to the chat after looking at a part from it", () => {
  const part = run({ type: "showChat" }, { type: "select", part: "api" });
  expect(boardReducer(part, { type: "clearSelection" })).toEqual({ ...INITIAL_STATE, chatting: true });
});
