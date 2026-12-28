import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { agentsWithoutEffort, brokenRules } from "../helper/drawing/rules";
import type { BoardSpec } from "../shared/board";
import { board } from "./fixtures";

const proof = { file: "src/main.ts", quote: "start() \u2014 now" };
const good: BoardSpec = {
  ...board,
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
afterAll(() => rm(root, { recursive: true, force: true }));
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
it("wants the framework and model of an agent, and asks for its effort", async () => {
  const agent = (basics: Record<string, string>, name = "Coding agent") =>
    withPart("api", { name, ...set(basics) });
  expect(await broken(agent({ Framework: "Pi" }))).toContain("part api: add Model");
  expect(await broken(agent({ Model: "Claude Opus" }))).toContain("part api: add Framework");
  expect(await broken(agent({ Framework: "Pi", Model: "Claude Opus" }))).toBe("");
  expect(await broken(agent({}, "Briefs the agent"))).toBe("");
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
