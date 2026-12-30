import { expect, it, vi } from "vitest";
import type { AskEvent } from "@shared/protocol";
import { startsItself, type Work } from "@shared/chat";
import { board } from "./fixtures";

const { follow } = vi.hoisted(() => ({ follow: vi.fn() }));
vi.mock("../helper/claude/follow", async (real) => ({ ...(await real<object>()), follow }));
vi.mock("../helper/claude/session", async (real) => ({
  ...(await real<object>()),
  sessionIn: async () => ({}),
}));
vi.mock("../helper/storage/settings", () => ({ loadSettings: async () => ({}) }));
vi.mock("@anthropic-ai/claude-agent-sdk", async (real) => ({ ...(await real<object>()), query: () => [] }));

it("shows a proposal without what Claude writes after it", async () => {
  const plan = { title: "Failed emails are tried again", what: "Up to 3 times.", parts: ["api"] };
  follow.mockImplementationOnce(async function* () {
    yield { type: "plan", plan: { ...plan, answer: "There are three tables." } };
    yield { type: "text", text: "The proposal is ready for you to review." };
  });
  const { ask } = await import("../helper/claude/ask");
  const events: AskEvent[] = [];
  for await (const event of ask({
    ...{ root: "/", board, question: "fix it", canChange: true },
    abort: new AbortController(),
  }))
    events.push(event);
  expect(events).toEqual([
    { type: "plan", plan },
    { type: "text", text: "There are three tables." },
  ]);
});

it("starts a change by itself, unless there is something to decide", () => {
  const plan = { title: "Failed emails are tried again", what: "Up to 3 times.", parts: ["api"] };
  const place = { id: "_folder--shop-1", names: ["shop"] };
  const work: Work = {
    state: "planned",
    title: plan.title,
    parts: ["api"],
    place,
    differences: [],
    files: 0,
  };
  expect(startsItself(plan, work)).toBe(true);
  expect(startsItself({ ...plan, decide: "This deletes all saved orders. Is that all right?" }, work)).toBe(
    false,
  );
  // An answer without a change starts nothing.
  expect(startsItself(undefined, work)).toBe(false);
});
