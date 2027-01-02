import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { checkPair } from "../helper/drawing/flow-pair";
import { brokenWatch, mayBeWatched } from "../helper/drawing/rules";
import { changedIn, fileAt } from "../helper/storage/commits";
import { parseDiff } from "../shared/diff";
import type { FlowPairSpec } from "../shared/explanation";
import { board } from "./fixtures";

let root: string;
let before: string;
let sha: string;
const git = (...args: string[]) =>
  execFileSync("git", ["-C", root, "-c", "user.name=a", "-c", "user.email=a@b.c", ...args], {
    encoding: "utf8",
  }).trim();
async function commit(text: string) {
  await writeFile(path.join(root, "order.ts"), text);
  git("add", "-A", "-f");
  git("commit", "-qm", "Order");
  return git("rev-parse", "HEAD");
}
beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "jigsaw-pair-"));
  git("init", "-q");
  await writeFile(path.join(root, ".env"), "KEY=secret");
  before = await commit("takeOrder()\nsaveAtOnce()\n");
  sha = await commit("takeOrder()\nputInQueue()\n");
  // What is in the folder by now proves nothing about either.
  await writeFile(path.join(root, "order.ts"), "somethingElse()\n");
});
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

type Step = FlowPairSpec["now"][number];
const step = (wire: string, quote: string, more: Partial<Step> = {}): Step => ({
  title: "An order arrives",
  text: "The order goes on.",
  focus: ["api"],
  moves: [{ wire, label: "order" }],
  lines: [],
  proof: { file: "order.ts", quote },
  ...more,
});
const first = step("order", "takeOrder()");
const good: FlowPairSpec = {
  before: [first, step("save", "saveAtOnce()")],
  now: [first, step("queue", "putInQueue()")],
};
async function check(change: Partial<FlowPairSpec>) {
  const files = parseDiff((await changedIn(root, before, sha, new Set()))!.patch);
  const about = { sha, before, title: "", at: "", parts: [] };
  return checkPair({ root, board, change: about, title: "An order", files }, { ...good, ...change });
}

it("takes two flows that are each backed by the code of their time", async () => {
  const { problems, pair } = await check({});
  expect(problems).toEqual([]);
  expect(pair?.before).toMatchObject({ id: "before", title: "An order" });
  expect(pair?.now.steps[1].proof).toEqual({ file: "order.ts", quote: "putInQueue()", line: 2 });
});
it("does not take code from the wrong side of the change", async () => {
  const { problems, pair } = await check({ before: good.now });
  expect(problems.join()).toContain("the quote was not found in order.ts");
  expect(pair).toBeNull();
});
it("wants a difference that can be seen, and that the change proves", async () => {
  const says = async (change: Partial<FlowPairSpec>) => (await check(change)).problems.join();
  expect(await says({ now: [first, step("save", "putInQueue()", { text: "It waits." })] })).toContain(
    "look the same",
  );
  const unproven = {
    before: [first, step("save", "takeOrder()")],
    now: [first, step("queue", "takeOrder()")],
  };
  expect(await says(unproven)).toContain("no step quotes a line");
  expect(await says({ now: [first, step("queue", "putInQueue()", { moves: [] })] })).toContain(
    "nothing to see",
  );
  expect(
    await says({ now: [first, step("queue", "putInQueue()", { text: "Calls put_in_queue." })] }),
  ).toContain("plain words");
  expect(await says({ now: [first, step("teleport", "putInQueue()")] })).toContain("unknown wire");
  // Waiting inside a part is something to see too.
  const line = { part: "jobs", text: "waiting", after: 0 };
  expect(await says({ now: [first, step("queue", "putInQueue()", { moves: [], lines: [line] })] })).toBe("");
});
it("reads no private files, and none outside the folder", async () => {
  expect(await fileAt(root, sha, "order.ts")).toContain("putInQueue");
  for (const file of [".env", "../order.ts", "/etc/hosts", "gone.ts"])
    expect(await fileAt(root, sha, file), file).toBeNull();
  expect(await fileAt(root, "HEAD", "order.ts")).toBeNull();
});
it("wants plain words for what can be watched", () => {
  expect(brokenWatch(null)).toEqual([]);
  expect(brokenWatch("New code is merged")).toEqual([]);
  expect(brokenWatch("save_order runs")).toHaveLength(1);
});
it("suspects something to watch only where parts that changed are connected", () => {
  const proof = { file: "order.ts", quote: "putInQueue()" };
  const differs = (part: string, was?: string) => ({ part, before: was, now: "Waits", proof });
  expect(mayBeWatched(board, [differs("api", "Saves"), differs("db", "Is written to")])).toBe(true);
  expect(mayBeWatched(board, [differs("web", "Sends"), differs("db", "Is written to")])).toBe(false);
  expect(mayBeWatched(board, [differs("api", "Saves"), differs("db")])).toBe(false);
});
