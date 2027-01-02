import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { branchesOf, switchBranch } from "../helper/storage/branches";
import { branchOf } from "../helper/storage/local-git";

let dir: string;
let folder: string;
const git = (...args: string[]) =>
  execFileSync("git", ["-C", folder, "-c", "user.name=a", "-c", "user.email=a@b.co", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  }).trim();
const put = (file: string, text: string) => writeFile(path.join(folder, file), text);
// Git may give files the line ends of Windows there.
const read = async (file: string) =>
  (await readFile(path.join(folder, file), "utf8")).replaceAll("\r\n", "\n");
async function commit(file: string, text: string, day: number) {
  await put(file, text);
  git("add", "-Af", file);
  const date = `2026-01-0${day}T00:00:00Z`;
  execFileSync("git", ["-C", folder, "-c", "user.name=a", "-c", "user.email=a@b.co", "commit", "-qm", "x"], {
    env: { ...process.env, GIT_COMMITTER_DATE: date },
  });
}
beforeEach(async () => {
  dir = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-branches-")));
  folder = path.join(dir, "shop");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", path.join(dir, "there.git")]);
  execFileSync("git", ["init", "-q", "-b", "main", folder]);
  await commit("a.ts", "main\n", 1);
  git("remote", "add", "origin", path.join(dir, "there.git"));
  git("switch", "-qc", "feature/mail");
  await commit("a.ts", "feature\n", 3);
  git("switch", "-qc", "theirs", "main");
  await commit("b.ts", "theirs\n", 2);
  git("push", "-q", "origin", "main", "theirs");
  git("remote", "set-head", "origin", "main");
  git("switch", "-q", "main");
  git("branch", "-qD", "theirs");
});
afterEach(() => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

it("lists the newest first, and those that are only there apart", async () => {
  expect(await branchesOf(folder)).toEqual({
    here: ["feature/mail", "main"],
    there: [{ id: "origin/theirs", name: "theirs" }],
    unfinished: false,
  });
});
it("switches, and gets a branch that was not here yet", async () => {
  await switchBranch(folder, "feature/mail");
  expect([await branchOf(folder), await read("a.ts")]).toEqual(["feature/mail", "feature\n"]);
  await switchBranch(folder, "origin/theirs");
  expect([await branchOf(folder), await read("b.ts")]).toEqual(["theirs", "theirs\n"]);
  expect(git("rev-parse", "--abbrev-ref", "theirs@{u}")).toBe("origin/theirs");
});
it("takes unfinished work along, but never writes over it", async () => {
  await put("notes.md", "mine\n");
  expect((await branchesOf(folder)).unfinished).toBe(true);
  await switchBranch(folder, "feature/mail");
  expect(await read("notes.md")).toBe("mine\n");
  await put("a.ts", "unfinished\n");
  await expect(switchBranch(folder, "main")).rejects.toThrow("unfinished changes are in the way");
  expect([await branchOf(folder), await read("a.ts")]).toEqual(["feature/mail", "unfinished\n"]);
});
it("never replaces an ignored file, such as one with passwords", async () => {
  git("switch", "-q", "feature/mail");
  await commit(".env", "KEY=theirs\n", 4);
  git("switch", "-q", "main");
  await put(".git/info/exclude", ".env\n");
  await put(".env", "KEY=mine\n");
  await expect(switchBranch(folder, "feature/mail")).rejects.toThrow("in the way");
  expect(await read(".env")).toBe("KEY=mine\n");
});
it("runs no hooks of the project", async () => {
  await mkdir(path.join(folder, ".git/hooks"), { recursive: true });
  await put(".git/hooks/post-checkout", `#!/bin/sh\ntouch "${dir}/ran"\n`);
  await chmod(path.join(folder, ".git/hooks/post-checkout"), 0o755);
  await switchBranch(folder, "feature/mail");
  expect(existsSync(path.join(dir, "ran"))).toBe(false);
});
it("stays when that would lose commits, or the branch is gone or open elsewhere", async () => {
  await expect(switchBranch(folder, "--detach")).rejects.toThrow("gone");
  git("worktree", "add", "-q", path.join(dir, "other"), "feature/mail");
  await expect(switchBranch(folder, "feature/mail")).rejects.toThrow("another folder");
  git("switch", "-q", "--detach");
  await commit("c.ts", "alone\n", 5);
  await expect(switchBranch(folder, "main")).rejects.toThrow("on no branch");
  await mkdir(path.join(folder, ".git/rebase-merge"));
  await expect(switchBranch(folder, "main")).rejects.toThrow("middle of a merge or rebase");
});
