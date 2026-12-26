import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { verify } from "../helper/drawing/verify";
import { readInside, resolveInside } from "../helper/storage/repository";
import { board as saved } from "./fixtures";

const board = { ...saved, parts: saved.parts.map((p) => ({ ...p, about: "Runs first." })) };

let base: string;
let root: string;
beforeAll(async () => {
  base = await mkdtemp(path.join(tmpdir(), "repo-board-"));
  root = path.join(base, "repo");
  await mkdir(path.join(root, "src"), { recursive: true });
  await mkdir(path.join(root, ".git"));
  await mkdir(path.join(base, "repo-other"));
  await writeFile(path.join(root, "src/main.ts"), "start()\n");
  await writeFile(path.join(root, ".git/config"), "secret");
  await writeFile(path.join(base, "secret.txt"), "secret");
  await writeFile(path.join(base, "repo-other/x.txt"), "secret");
  await symlink(path.join(base, "secret.txt"), path.join(root, "link.txt"));
});
afterAll(() => rm(base, { recursive: true, force: true }));

it("reads files inside the repository only", async () => {
  expect(await readInside(root, "src/main.ts")).toBe("start()\n");
  for (const file of [
    "../secret.txt",
    "../repo-other/x.txt",
    "/etc/hosts",
    "link.txt",
    ".git/config",
    "missing.ts",
  ])
    expect(await readInside(root, file), file).toBeNull();
  expect(await resolveInside(root, "..")).toBeNull();
});
const groups = board.groups.map((g) => ({ ...g, about: `${g.label} does its job.` }));
it("reports claims whose quote is not in the code", async () => {
  const lie = { file: "src/main.ts", quote: "launchRockets()", line: 1 };
  const parts = board.parts.map((p) => (p.id === "cache" ? { ...p, proof: [lie] } : p));
  const { board: checked, problems } = await verify(root, { ...board, groups, parts });
  expect(problems.join(" ")).toContain("cache");
  expect(checked.parts.map((p) => p.id)).not.toContain("cache");
  expect(checked.wires.map((w) => w.id)).not.toContain("read");
});
it("keeps only the lines of an explanation that the code backs up", async () => {
  const how = [
    { text: "Starts first.", proof: { file: "src/main.ts", quote: "start()" } },
    { text: "Launches.", proof: { file: "src/main.ts", quote: "launch()" } },
  ];
  const parts = board.parts.map((p) => (p.id === "api" ? { ...p, how } : p));
  const { board: checked, problems } = await verify(root, { ...board, groups, parts });
  const kept = checked.parts.find((p) => p.id === "api")!.how;
  expect(kept).toMatchObject([{ text: "Starts first.", proof: { line: 1 } }]);
  expect(problems.join(" ")).toContain("part api how 2");
});
it("drops an explanation the code does not back up, but keeps the row", async () => {
  const row = { label: "/v1/orders", value: "GET" };
  const good = { ...row, what: "Lists orders.", proof: { file: "src/main.ts", quote: "start()" } };
  const bad = { ...row, what: "Launches.", proof: { file: "src/main.ts", quote: "launch()" } };
  const parts = board.parts.map((p) => (p.id === "api" ? { ...p, rows: [good, bad] } : p));
  const { board: checked } = await verify(root, { ...board, groups, parts });
  const [first, second] = checked.parts.find((p) => p.id === "api")!.rows;
  expect(first).toMatchObject({ what: "Lists orders.", proof: { line: 1 } });
  expect(second).toEqual(row);
});
