import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { parseDiff } from "@shared/diff";

const project = "_folder--shop-1a2b3c4d";
const LINES = ["one", "two", "three", "four", "five", "six", "seven"];
const text = (...changes: [number, string][]) =>
  LINES.map((line, i) => changes.find(([at]) => at === i)?.[1] ?? line).join("\n") + "\n";

let data: string;
let root: string;
let copies: typeof import("../helper/storage/copies");
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
  copies = await import("../helper/storage/copies");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
beforeEach(async () => {
  root = await mkdtemp(path.join(data, "folder-"));
  await put("a.txt", text());
  await put("old.txt", "old\n");
  await put(".gitignore", "built\n");
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "-A"], { cwd: root });
});

async function put(file: string, content: string, dir = root) {
  await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
  await writeFile(path.join(dir, file), content);
}
const read = (file: string, dir = root) => readFile(path.join(dir, file), "utf8");

it("copies unfinished work, but no secrets, links or ignored files", async () => {
  await put("a.txt", "unfinished\n");
  await put("new.txt", "new\n");
  await put(".env", "KEY=1\n");
  await put("built/out.txt", "x\n");
  await symlink("/etc/hosts", path.join(root, "link"));
  const dir = await copies.makeCopy(root, project, "one");
  expect(await read("a.txt", dir)).toBe("unfinished\n");
  expect(await read("new.txt", dir)).toBe("new\n");
  for (const file of [".env", "built/out.txt", "link"]) expect(existsSync(path.join(dir, file))).toBe(false);
  expect(await copies.patchOf(dir)).toBe("");
});

it("leaves the folder alone until a change is kept, and can take it back", async () => {
  const dir = await copies.makeCopy(root, project, "one");
  await put("a.txt", text([1, "TWO"]), dir);
  await put("in/new.txt", "new\n", dir);
  await rm(path.join(dir, "old.txt"));
  expect(parseDiff(await copies.patchOf(dir)).map(({ file, state }) => [file, state])).toEqual([
    ["a.txt", "changed"],
    ["in/new.txt", "added"],
    ["old.txt", "removed"],
  ]);
  expect(await read("a.txt")).toBe(text());

  await copies.keepCopy(root, dir);
  expect(await read("a.txt")).toBe(text([1, "TWO"]));
  expect(await read("in/new.txt")).toBe("new\n");
  expect(existsSync(path.join(root, "old.txt"))).toBe(false);

  await copies.takeBack(root, dir);
  expect(await read("a.txt")).toBe(text());
  expect(await read("old.txt")).toBe("old\n");
  expect(existsSync(path.join(root, "in/new.txt"))).toBe(false);
});

it("keeps what the person changed elsewhere in the same file", async () => {
  const dir = await copies.makeCopy(root, project, "one");
  await put("a.txt", text([0, "ONE"]), dir);
  await copies.patchOf(dir);
  await put("a.txt", text([6, "SEVEN"]));
  await copies.keepCopy(root, dir);
  expect(await read("a.txt")).toBe(text([0, "ONE"], [6, "SEVEN"]));
  await copies.takeBack(root, dir);
  expect(await read("a.txt")).toBe(text([6, "SEVEN"]));
});

it("writes nothing at all when the person changed the same lines", async () => {
  const dir = await copies.makeCopy(root, project, "one");
  await put("a.txt", text([2, "THREE"]), dir);
  await put("b.txt", "b\n", dir);
  await copies.patchOf(dir);
  await put("a.txt", text([2, "mine"]));
  await expect(copies.keepCopy(root, dir)).rejects.toMatchObject({ files: ["a.txt"] });
  expect(await read("a.txt")).toBe(text([2, "mine"]));
  expect(existsSync(path.join(root, "b.txt"))).toBe(false);
});

it("never writes through a link out of the folder", async () => {
  const dir = await copies.makeCopy(root, project, "one");
  await put("out/file.txt", "x\n", dir);
  await copies.patchOf(dir);
  const outside = await mkdtemp(path.join(data, "outside-"));
  await symlink(outside, path.join(root, "out"));
  await expect(copies.keepCopy(root, dir)).rejects.toThrow("cannot be changed");
  expect(existsSync(path.join(outside, "file.txt"))).toBe(false);
});

it("says what is missing when a folder has no git", async () => {
  const bare = await mkdtemp(path.join(tmpdir(), "jigsaw-bare-"));
  await expect(copies.makeCopy(bare, project, "two")).rejects.toThrow("needs git");
  await rm(bare, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

it("can be looked at many times at once, also after it broke off", async () => {
  const dir = await copies.makeCopy(root, project, "one");
  await put("a.txt", text([1, "TWO"]), dir);
  await put(".git/index.lock", "", dir);
  const patches = await Promise.all([1, 2, 3, 4].map(() => copies.patchOf(dir)));
  expect(new Set(patches).size).toBe(1);
  expect(patches[0]).toContain("+TWO");
});

it("brings back a deleted picture byte for byte", async () => {
  const picture = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0xff, 0xfe, 0x0a, 0x0d, 0x80]);
  await writeFile(path.join(root, "logo.png"), picture);
  const dir = await copies.makeCopy(root, project, "one");
  await rm(path.join(dir, "logo.png"));
  await copies.patchOf(dir);
  await copies.keepCopy(root, dir);
  expect(existsSync(path.join(root, "logo.png"))).toBe(false);
  await copies.takeBack(root, dir);
  expect(await readFile(path.join(root, "logo.png"))).toEqual(picture);
});
