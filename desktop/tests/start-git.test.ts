import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { News } from "@shared/changes";
import { board as saved } from "./fixtures";

const { draw } = vi.hoisted(() => ({ draw: vi.fn() }));
vi.mock("../helper/drawing/draw", () => ({ draw }));
vi.mock("../helper/claude/group-commits", () => ({
  groupCommits: vi.fn().mockRejectedValue(new Error("Not signed in")),
}));

const context = { id: 1, emit() {} };
const git = (...args: string[]) =>
  execFileSync("git", ["-C", folder, "-c", "user.name=a", "-c", "user.email=a@b.co", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  }).trim();
let dir: string;
let folder: string;
let id: string;
let handlers: (typeof import("../helper/handlers"))["handlers"];
let boards: typeof import("../helper/storage/boards");
beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  dir = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-start-git-")));
  vi.stubEnv("BOARD_DATA", path.join(dir, "app"));
  // As for someone who never used git.
  vi.stubEnv("GIT_CONFIG_GLOBAL", "/dev/null");
  vi.stubEnv("GIT_CONFIG_SYSTEM", "/dev/null");
  folder = path.join(dir, "shop");
  await mkdir(path.join(folder, "src"), { recursive: true });
  await writeFile(path.join(folder, "src/main.ts"), "start()\n");
  await writeFile(path.join(folder, "src/api.ts"), "first()\n");
  await writeFile(path.join(folder, ".env"), "KEY=hidden\n");
  await writeFile(path.join(folder, ".gitignore"), "notes.md\n");
  await writeFile(path.join(folder, "notes.md"), "mine\n");
  ({ handlers } = await import("../helper/handlers"));
  boards = await import("../helper/storage/boards");
  const { addFolder } = await import("../helper/storage/folders");
  id = await addFolder(folder);
  const parts = saved.parts.map((p) =>
    p.id === "api" ? { ...p, proof: [{ file: "src/api.ts", quote: "first()", line: 1 }] } : p,
  );
  await boards.saveBoard(id, { ...saved, parts, sha: "" });
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const news = () => handlers.news({ board: id, follow: true }, context);

it("says that a folder has no git, starts it, and follows the code from there", async () => {
  expect(await news()).toBe("no git");
  await handlers.startGit({ board: id }, context);
  expect(git("ls-files").split("\n")).toEqual([".gitignore", "src/api.ts", "src/main.ts"]);
  expect(git("status", "--porcelain")).toBe("");
  expect(await readFile(path.join(folder, ".gitignore"), "utf8")).toBe("notes.md\n");

  // The board fits the first commit already, so nothing is drawn.
  expect(await news()).toMatchObject({ sha: git("rev-parse", "HEAD"), changes: [], updating: false });
  expect(draw).not.toHaveBeenCalled();

  await writeFile(path.join(folder, "src/api.ts"), "first()\nsecond()\n");
  git("commit", "-qam", "Second");
  const { changes } = (await handlers.news({ board: id, follow: false }, context)) as News;
  expect(changes).toMatchObject([{ title: "Second", parts: ["api"] }]);
});
it("leaves a board that no longer fits the code to be drawn again", async () => {
  await writeFile(path.join(folder, "src/api.ts"), "other()\n");
  await handlers.startGit({ board: id }, context);
  expect((await boards.loadBoard(id))!.sha).toBe("");
});
it("never touches git that is there but cannot be read", async () => {
  await writeFile(path.join(folder, ".git"), "broken");
  await expect(handlers.startGit({ board: id }, context)).rejects.toThrow("could not read");
  expect(await readFile(path.join(folder, ".git"), "utf8")).toBe("broken");
});
it("leaves the folder as it was when git fails", async () => {
  // Git refuses to add a repository that has no commit.
  await mkdir(path.join(folder, "vendor"));
  execFileSync("git", ["init", "-q", path.join(folder, "vendor")]);
  await writeFile(path.join(folder, "vendor/a.ts"), "a()\n");
  await expect(handlers.startGit({ board: id }, context)).rejects.toThrow("as they were");
  expect(existsSync(path.join(folder, ".git"))).toBe(false);
  expect(existsSync(path.join(folder, "vendor/.git"))).toBe(true);
});
