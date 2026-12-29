import { expect, it } from "vitest";
import type { AskEvent } from "@shared/protocol";
import { stepsTool } from "../helper/claude/follow";

const steps = ["Try failed emails again", "Give up after three tries", "Say so in the log"];

function start() {
  const events: AskEvent[] = [];
  const { showSteps, allDone } = stepsTool((event) => events.push(event));
  const show = (current: number) => showSteps.handler({ steps, current }, {});
  const done = () => events.map((e) => (e.type === "checklist" ? e.checklist.done : null));
  return { show, allDone, done };
}

it("checks off the steps before the one Claude is at, and all of them at the end", async () => {
  const { show, allDone, done } = start();
  await show(1);
  await show(3);
  allDone();
  expect(done()).toEqual([0, 2, 3]);
});
it("does not call a change done because Claude counted too far", async () => {
  const { show, done } = start();
  await show(9);
  expect(done()).toEqual([2]);
});
it("shows no steps at the end when there were none", () => {
  const { allDone, done } = start();
  allDone();
  expect(done()).toEqual([]);
});
