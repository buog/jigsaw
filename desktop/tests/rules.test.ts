import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  agentsWithoutEffort,
  brokenRules,
  brokenDifferences,
  brokenGroups,
  brokenLevels,
  brokenPlan,
  neverBusy,
} from "../helper/drawing/rules";
import type { BoardSpec } from "../shared/board";
import { parseDiff } from "../shared/diff";
import type { Difference } from "../shared/explanation";
import { board } from "./fixtures";

const proof = { file: "src/main.ts", quote: "start() \u2014 now" };
const good: BoardSpec = {
  ...board,
  groups: board.groups.map((g) => ({ ...g, what: g.what! })),
  parts: board.parts.map((p) => ({ ...p, basics: p.basics?.map((b) => ({ ...b, proof })), proof: [proof] })),
  flows: [
    {
      ...board.flows[0],
      steps: board.flows[0].steps.map((s, i) => (i ? s : { ...s, focus: ["buyer", "web"] })),
    },
  ],
};
const withPart = (id: string, change: Partial<BoardSpec["parts"][number]>): BoardSpec => ({
  ...good,
  parts: good.parts.map((p) => (p.id === id ? { ...p, ...change } : p)),
});

let root: string;
beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "jigsaw-rules-"));
  execFileSync("git", ["init", "-q", root]);
  await writeFile(
    path.join(root, "README.md"),
    "Shop lets small teams sell things online without any code at all.",
  );
  await writeFile(
    path.join(root, "schema.sql"),
    "create table public.run_steps (id int); create table people (id int); create view recent as select * from people;",
  );
});
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
const broken = async (spec: BoardSpec, inside = false) => (await brokenRules(root, spec, inside)).join("\n");

it("accepts a good board, whatever its quotes hold", async () => {
  expect(await broken(good)).toBe("");
});
it("refuses texts too long to read", async () => {
  expect(await broken(withPart("api", { what: "a".repeat(171) }))).toContain("part api");
  const [flow] = good.flows;
  const steps = flow.steps.map((s) => ({ ...s, text: "a".repeat(151) }));
  expect(await broken({ ...good, flows: [{ ...flow, steps }] })).toContain("flow buy step 2");
});
it("refuses a group named like a part in it", async () => {
  expect(await broken(withPart("db", { name: "data" }))).toContain("group data");
});
it("refuses a group whose text is long, or only lists its parts", async () => {
  const about = (what: string) =>
    broken({ ...good, groups: good.groups.map((g) => (g.id === "back" ? { ...g, what } : g)) });
  expect(await about("a".repeat(171))).toContain("group back");
  expect(await about("Holds the api, the jobs and the mail.")).toContain("lists its parts");
  expect(await about("Runs on our server. The api takes orders and the rest carries them out.")).toBe("");
});
it("refuses em dashes in what people read", async () => {
  expect(await broken(withPart("api", { short: "Fast \u2014 and safe" }))).toContain("em dash");
});
it("limits the parts inside a part", async () => {
  const parts = Array.from({ length: 11 }, (_, i) => ({ ...good.parts[0], id: `p${i}` }));
  expect(await broken({ ...good, parts }, true)).toContain("11 is too many");
});
it("limits what a part lists, except the tables a part uses", async () => {
  const rows = Array.from({ length: 13 }, (_, i) => ({ label: `thing ${i}` }));
  expect(await broken(withPart("db", { rows }))).toContain("part db: lists more than 12");
  expect(await broken(withPart("api", { rows }), true)).toContain("part api: lists more than 12");
  expect(await broken(withPart("db", { rows }), true)).toBe("");
});
it("wants the exact names of tables and views", async () => {
  const rows = (...labels: string[]) => ({ rows: labels.map((label) => ({ label })) });
  expect(await broken(withPart("db", rows("run_steps", "public.run_steps", "people", "recent")))).toBe("");
  const wrong = await broken(withPart("db", rows("Run steps", "people", "Settings")));
  expect(wrong).toContain('row "Run steps"');
  expect(wrong).toContain('row "Settings"');
  // A store that is not this database, such as a cache.
  expect(await broken(withPart("db", rows("sessions", "locks", "people")))).toBe("");
});
const set = (basics: Record<string, string>) => ({
  basics: Object.entries(basics).map(([label, value]) => ({ label, value, proof })),
});
it("wants the basics of stores, apps and agents", async () => {
  for (const clear of ["Postgres 17 on Supabase", "Redis", "SQLite files"])
    expect(await broken(withPart("db", set({ Type: clear }))), clear).toBe("");
  for (const vague of ["", "Supabase", "user_api_key table", "Supabase, lib/hook.ts", "memory.trace"])
    expect(await broken(withPart("db", set({ Type: vague }))), vague).toContain("part db: Type");
  expect(await broken(withPart("web", { kind: "app" }))).toContain("part web: add Framework");
  expect(await broken(withPart("web", { kind: "app", ...set({ Framework: "Next.js 16" }) }))).toBe("");
  expect(await broken(withPart("api", set({ Framework: "src/api/server.ts" })))).toContain(
    "name from the code",
  );
});
it("wants only names for what a part is built with", async () => {
  const runsOn = (value: string) => broken(withPart("api", set({ "Runs on": value })));
  expect(await runsOn("Bun, built into one program")).toContain('write "Bun"');
  for (const names of ["Bun", "Docker with Sysbox, or Kubernetes", "Pi 1.12, eve 1.23"])
    expect(await runsOn(names), names).toBe("");
  // How a setting changes is worth saying.
  expect(await broken(withPart("api", set({ Effort: "Medium, low for small jobs" })))).toBe("");
});
it("does not take an AI agent for a server or a worker", async () => {
  const basics = set({ Framework: "Pi", Model: "Claude Opus" });
  const says = (kind: "agent" | "service" | "worker", name: string) =>
    broken(withPart("api", { name, kind, ...basics }));
  expect(await says("service", "Main agent")).toContain('its kind is "agent", not "service"');
  expect(await says("worker", "Coding agent")).toContain('its kind is "agent", not "worker"');
  expect(await says("agent", "Coding agent")).toBe("");
  expect(await says("worker", "Watches the agent")).toBe("");
});
it("wants the framework and model of an agent, and asks for its effort", async () => {
  const agent = (basics: Record<string, string>) =>
    withPart("api", { name: "Coding agent", kind: "agent", ...set(basics) });
  expect(await broken(agent({ Framework: "Pi" }))).toContain("part api: add Model");
  expect(await broken(agent({ Model: "Claude Opus" }))).toContain("part api: add Framework");
  expect(await broken(agent({ Framework: "Pi", Model: "Claude Opus" }))).toBe("");
  expect(await broken(withPart("api", { name: "Briefs the agent" }))).toBe("");
  const asked = (basics: Record<string, string>) => agentsWithoutEffort(agent(basics)).map(({ id }) => id);
  expect(asked({ Framework: "Pi", Model: "Claude Opus" })).toEqual(["api"]);
  expect(asked({ Framework: "Pi", Model: "Claude Opus", Effort: "medium" })).toEqual([]);
});
it("wants a summary told in its own words", async () => {
  const told = (summary: string) => broken({ ...good, summary });
  expect(await told("You ask for a change in chat. It writes the code and hands you a pull request.")).toBe(
    "",
  );
  expect(await told("Shop is a self-hosted store factory: people order and agents deliver.")).toContain(
    "tagline",
  );
  expect(await told("An open source platform for selling.")).toContain("tagline");
  expect(await told("It lets small teams sell things online, without any code.")).toContain("README");
  expect(await told("You sell. ".repeat(30))).toContain("longer than");
});

it("wants the before and after of a change to be clear, and proven by a line that changed", () => {
  const files = parseDiff(
    "diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1,2 +1,2 @@\n start()\n-every(5)\n+every(60)\n",
  );
  const shown = { file: "src/a.ts", quote: "every(60)" };
  const check = (...some: Partial<Difference>[]) =>
    brokenDifferences(
      good,
      { files, newParts: ["api"] },
      some.map((one) => ({ part: "web", now: "Looks once a minute", proof: shown, ...one })),
    );
  expect(check({ before: "Looks every 5 seconds" })).toEqual([]);
  expect(check({ now: "Works on macOS and/or Node.js" })).toEqual([]);
  expect(check({ proof: { ...shown, quote: "every(5)" } })).toEqual([]);
  expect(check({ part: "nowhere" })).toHaveLength(1);
  expect(check({ before: "looks once a minute " })).toHaveLength(1);
  expect(check({ before: "Calls save_order" })).toHaveLength(1);
  expect(check({ now: "Uses src/order.ts" })).toHaveLength(1);
  expect(check({}, {})).toHaveLength(1);
  // A line that is only near the change proves nothing.
  expect(check({ proof: { ...shown, quote: "start()" } })).toHaveLength(1);
  expect(check({ proof: { ...shown, file: "src/b.ts" } })).toHaveLength(1);
  expect(check({ part: "api", isNew: true })).toEqual([]);
  expect(check({ part: "api", isNew: true, before: "Nothing" })).toHaveLength(1);
  expect(check({ isNew: true })).toHaveLength(1);
});
it("wants every commit in one change, in order, with a title in plain words", () => {
  const chats = { title: "Chats are kept", commits: [1, 2] };
  expect(brokenGroups(3, [chats, { title: "The website is online", commits: [3] }])).toEqual([]);
  for (const commits of [[], [2], [4], [3, 3]])
    expect(brokenGroups(3, [chats, { title: "Other", commits }]).join()).toContain("each once and in order");
  const titled = (title: string) => brokenGroups(1, [{ title, commits: [1] }]).join();
  expect(titled("Change saveChat() to keep chats")).toContain("plain words");
  expect(titled("Chats are kept on your Mac and can be read again whenever you like")).toContain(
    "longer than",
  );
  expect(brokenGroups(1, [{ title: "saveChat()", commits: [1] }], { titles: false })).toEqual([]);
});

it("wants a plan that can be agreed to at a glance", () => {
  const plan = {
    title: "Failed emails are tried again",
    what: "They are sent up to 3 times.",
    parts: ["mail"],
  };
  expect(brokenPlan(board, plan)).toEqual([]);
  expect(brokenPlan(board, { ...plan, parts: ["post"] })[0]).toContain("no part post");
  expect(brokenPlan(board, { ...plan, parts: [] })).toHaveLength(1);
  expect(brokenPlan(board, { ...plan, what: "Changes send_mail() to loop." })[0]).toContain("plain words");
  expect(brokenPlan(board, { ...plan, what: "word ".repeat(60) })[0]).toContain("longer");
});
describe("boxes that fill up in a flow", () => {
  const [order, save] = board.flows[0].steps;
  type Fill = NonNullable<typeof order.fills>[number];
  const fill: Fill = { part: "api", what: "waiting", to: 2, after: 1 };
  const says = (...fills: Partial<Fill>[]) =>
    brokenLevels(
      { id: "buy", steps: fills.map((one) => ({ ...order, fills: [{ ...fill, ...one }] })) },
      board,
    ).join();

  it("takes boxes that a move brings", () => {
    expect(says({}, { to: 0 })).toBe("");
    expect(says({ after: 0 }, { to: 1 })).toBe("");
  });
  it("wants a move that has to do with the part, one name, and a change", () => {
    expect(says({ part: "db" })).toContain("neither reaches nor leaves it");
    expect(says({ after: 4 })).toContain("the step has 1");
    expect(says({}, { to: 1, what: "orders" })).toContain("use one name");
    expect(says({}, {})).toContain("already at 2");
    expect(says({ what: "order_rows" })).toContain("plain words");
  });
  it("takes only a limit that a quote shows", () => {
    const withLimit = (quote: string) =>
      brokenLevels(
        { id: "buy", steps: [{ ...order, proof: { file: "a.ts", quote }, fills: [{ ...fill, limit: 5 }] }] },
        board,
      );
    expect(withLimit("const MAX_TRIES = 5;")).toEqual([]);
    expect(withLimit("const WAIT = 15;").join()).toContain("shows that number");
    expect(says({ limit: 1 })).toContain("over their limit");
  });
  it("turns down boxes where the amount explains nothing", () => {
    expect(says({ to: 3, after: 0 }, { to: 4 })).toContain("say nothing");
    expect(says({ to: 1 }, { to: 0 })).toContain("say nothing");
    expect(says({ to: 3, tone: "bad" })).toBe("");
  });
  it("asks about places where things may wait only when no flow shows more than one thing at a time", () => {
    const ids = (move: object, fills?: Fill[]) => {
      const step = { ...save, moves: [{ wire: "save", label: "row", ...move }], fills };
      const flows = [{ ...board.flows[0], steps: [order, step] }];
      return neverBusy({ ...board, flows } as BoardSpec).map(({ id }) => id);
    };
    expect(ids({})).toEqual(["db"]);
    expect(ids({ count: 3 })).toEqual([]);
    expect(ids({}, [fill])).toEqual([]);
    expect(neverBusy(board as BoardSpec)).toEqual([]);
  });
});
