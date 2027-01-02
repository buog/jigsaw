import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { filesAround, namesUsedIn, unlistedTables } from "../helper/storage/table-uses";
import type { BoardSpec } from "../shared/board";
import { board } from "./fixtures";

const files: Record<string, string> = {
  "db/schema.sql": `create table runs (id int); create table people (id int); create table environments (id int);
    create table secrets (id int); create table audit_events (id int); create view run_list as select * from runs;`,
  "src/features/runs/queries.ts": 'db.from("run_list"); db.from("runs"); db.from("people")',
  "src/features/home/page.tsx": "nothing",
  "src/features/schedules/queries.ts": "sql`select * from audit_events`",
  "src/features/environments/queries.ts": 'db.from("environments")',
  "src/features/environments/queries.test.ts": 'db.from("secrets")',
  "worker/jobs.ts": 'db.from("secrets")',
};
let root: string;
beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "jigsaw-uses-"));
  execFileSync("git", ["init", "-q", root]);
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
});
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

const drawing = (quoted: string[], rows: string[]): BoardSpec => ({
  ...board,
  groups: [],
  wires: [],
  flows: [],
  parts: [
    { ...board.parts[1], proof: quoted.map((file) => ({ file, quote: "" })) },
    { ...board.parts[5], proof: [], rows: rows.map((label) => ({ label })) },
  ],
});
const three = ["runs/queries.ts", "home/page.tsx", "schedules/queries.ts"].map((f) => `src/features/${f}`);

it("finds tables used in and beside the quoted code, but not in tests or elsewhere", async () => {
  expect(await unlistedTables(root, drawing(three, ["run_list", "people"]))).toEqual([
    { table: "audit_events", file: "src/features/schedules/queries.ts" },
    { table: "environments", file: "src/features/environments/queries.ts" },
  ]);
});
it("has nothing to say when all are listed, or there is no database to list them on", async () => {
  expect(
    await unlistedTables(
      root,
      drawing(three, ["runs", "run_list", "people", "environments", "audit_events"]),
    ),
  ).toEqual([]);
  expect(await unlistedTables(root, drawing(three, ["Saved pages"]))).toEqual([]);
});
it("looks beside the quotes only when they come from several folders", () => {
  expect(filesAround(three.slice(0, 2), Object.keys(files))).toEqual(three.slice(0, 2));
});
it("tells tables from imports and plain English", () => {
  const code = `import x from "people"; // taken from runs, then update secrets
    q("SELECT * FROM runs JOIN public.people"); q("insert into audit_events")`;
  expect([...namesUsedIn(code)]).toEqual(["runs", "public.people", "audit_events"]);
});
