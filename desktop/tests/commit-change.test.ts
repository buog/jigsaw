import { execFileSync } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const project = "_folder--shop-1a2b3c4d";
const LINES = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const text = (...changes: [number, string][]) =>
  LINES.map((line, i) => changes.find(([at]) => at === i)?.[1] ?? line).join("\n") + "\n";

let data: string;
let root: string;
let copies: typeof import("../helper/storage/copies");
let commits: typeof import("../helper/storage/commit-change");
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
  // Not what whoever runs the tests has set, such as signing.
  vi.stubEnv("GIT_CONFIG_GLOBAL", path.join(data, "gitconfig"));
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
  await writeFile(
    path.join(data, "gitconfig"),
    "[user]\nname = Ada\nemail = ada@example.com\n[init]\ndefaultBranch = main\n",
  );
  copies = await import("../helper/storage/copies");
  commits = await import("../helper/storage/commit-change");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const put = async (file: string, content: string, dir = root) => {
  await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
  await writeFile(path.join(dir, file), content);
};
beforeEach(async () => {
  root = await mkdtemp(path.join(data, "folder-"));
  await put("a.txt", text());
  await put("old.txt", "old\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "First");
});
/** A change that is in the folder. */
async function changed(edit: (dir: string) => Promise<unknown>) {
  const dir = await copies.makeCopy(root, project, "one");
  await edit(dir);
  await copies.patchOf(dir);
  await copies.keepCopy(root, dir);
  return dir;
}

it("commits files that were changed, added and deleted, and leaves nothing behind", async () => {
  const dir = await changed(async (copy) => {
    await put("a.txt", text([1, "TWO"]), copy);
    await put("in/new, one.txt", "new\n", copy);
    await rm(path.join(copy, "old.txt"));
  });
  expect(await commits.planCommit(root, dir)).toMatchObject({
    ...{ branch: "main", files: ["a.txt", "in/new, one.txt", "old.txt"], to: undefined, skipsChecks: false },
  });
  const commit = await commits.commitChange(root, dir, "Two is loud\n\nIt was too quiet.");
  expect(git("rev-parse", "--short", "HEAD")).toBe(commit);
  expect(git("log", "-1", "--format=%an %s")).toBe("Ada Two is loud");
  expect(git("log", "-1", "--format=%b")).toBe("It was too quiet.");
  expect(git("show", "--name-status", "--format=", "HEAD")).toBe("M\ta.txt\nA\tin/new, one.txt\nD\told.txt");
  expect(git("status", "--porcelain")).toBe("");
  // There is nothing left to commit then.
  expect((await commits.planCommit(root, dir)).files).toEqual([]);
  expect(await commits.commitChange(root, dir, "Again")).toBeNull();
});

it("leaves the person's own work out, also in the same file, staged or not", async () => {
  await put("a.txt", text([8, "mine"]));
  await put("staged.txt", "staged\n");
  git("add", "staged.txt");
  await put("loose.txt", "loose\n");
  const dir = await changed((copy) => put("a.txt", text([0, "ONE"], [8, "mine"]), copy));
  await commits.commitChange(root, dir, "One is loud");
  expect(git("show", "HEAD:a.txt") + "\n").toBe(text([0, "ONE"]));
  expect(git("show", "--name-only", "--format=", "HEAD")).toBe("a.txt");
  expect(
    git("status", "--porcelain")
      .split("\n")
      .map((line) => line.trim()),
  ).toEqual(["M a.txt", "A  staged.txt", "?? loose.txt"]);
  expect(git("diff", "-U0", "a.txt")).toContain("+mine");
  expect(git("diff", "a.txt")).not.toContain("+ONE");
});

it("keeps what is staged in the same file", async () => {
  await put("a.txt", text([8, "mine"]));
  git("add", "a.txt");
  const dir = await changed((copy) => put("a.txt", text([0, "ONE"], [8, "mine"]), copy));
  await commits.commitChange(root, dir, "One is loud");
  expect(git("show", "HEAD:a.txt") + "\n").toBe(text([0, "ONE"]));
  expect(git("show", ":a.txt") + "\n").toBe(text([0, "ONE"], [8, "mine"]));
});

it("commits a file with other work in the same place only when told to", async () => {
  await put("a.txt", text([1, "mine"]));
  await put("b.txt", "loose\n");
  const dir = await changed((copy) => put("a.txt", text([1, "mine and more"]), copy));
  const head = git("rev-parse", "HEAD");
  expect((await commits.planCommit(root, dir)).mixed).toEqual(["a.txt"]);
  await expect(commits.commitChange(root, dir, "More")).rejects.toThrow("other work in a.txt");
  expect(git("rev-parse", "HEAD")).toBe(head);
  await commits.commitChange(root, dir, "More", ["a.txt"]);
  expect(git("show", "HEAD:a.txt") + "\n").toBe(text([1, "mine and more"]));
  expect(git("status", "--porcelain")).toBe("?? b.txt");
});

it("works in a project that is a folder of a repository", async () => {
  const top = root;
  await put("in/one.txt", "one\n");
  await put("in/two.txt", "two\n");
  git("add", "-A");
  git("commit", "-q", "-m", "More");
  root = path.join(top, "in");
  const dir = await changed(async (copy) => {
    await put("one.txt", "ONE\n", copy);
    await put("deep/new.txt", "new\n", copy);
    await rm(path.join(copy, "two.txt"));
  });
  await commits.commitChange(root, dir, "Louder");
  expect(git("show", "--name-status", "--format=", "HEAD")).toBe(
    "A\tin/deep/new.txt\nM\tin/one.txt\nD\tin/two.txt",
  );
  expect(git("status", "--porcelain")).toBe("");
});

it("keeps files that can be run, and line ends as git stores them", async () => {
  await put("run.sh", "echo 1\n");
  await put(".gitattributes", "*.win text eol=crlf\n");
  await put("a.win", "one\r\ntwo\r\n");
  git("add", "-A");
  // Windows has no such thing for a file, but git remembers it.
  git("update-index", "--chmod=+x", "run.sh");
  await chmod(path.join(root, "run.sh"), 0o755);
  git("commit", "-q", "-m", "More");
  const dir = await changed(async (copy) => {
    await put("run.sh", "echo 2\n", copy);
    await put("a.win", "one\r\nTWO\r\n", copy);
  });
  await commits.commitChange(root, dir, "Louder");
  expect(git("ls-tree", "HEAD", "run.sh")).toContain("100755");
  expect(execFileSync("git", ["show", "HEAD:a.win"], { cwd: root, encoding: "utf8" })).toBe("one\nTWO\n");
  expect(git("status", "--porcelain")).toBe("");
});

it("never runs the hooks of a project, and says that there are some", async () => {
  await put(".git/hooks/pre-commit", "#!/bin/sh\ntouch ran\nexit 1\n");
  await chmod(path.join(root, ".git/hooks/pre-commit"), 0o755);
  const dir = await changed((copy) => put("a.txt", text([0, "ONE"]), copy));
  expect((await commits.planCommit(root, dir)).skipsChecks).toBe(true);
  await commits.commitChange(root, dir, "One is loud");
  await expect(readFile(path.join(root, "ran"))).rejects.toThrow();
});

it("waits while git is halfway through something, or on no branch", async () => {
  const dir = await changed((copy) => put("a.txt", text([0, "ONE"]), copy));
  await put(".git/MERGE_HEAD", git("rev-parse", "HEAD"));
  await expect(commits.commitChange(root, dir, "One")).rejects.toThrow("middle of a merge");
  await rm(path.join(root, ".git/MERGE_HEAD"));
  git("checkout", "-q", "--detach");
  await expect(commits.commitChange(root, dir, "One")).rejects.toThrow("not on a branch");
});

it("pushes the branch, but never over newer commits", async () => {
  const there = await mkdtemp(path.join(data, "there-"));
  execFileSync("git", ["init", "-q", "--bare", there]);
  git("remote", "add", "origin", there);
  const dir = await changed((copy) => put("a.txt", text([0, "ONE"]), copy));
  expect(await commits.planCommit(root, dir)).toMatchObject({ to: "origin/main", earlier: 1 });
  const commit = await commits.commitChange(root, dir, "One is loud");
  await commits.push(root, commit!);
  expect(git("ls-remote", "origin", "main")).toContain(git("rev-parse", "HEAD"));
  expect(git("rev-parse", "--abbrev-ref", "@{upstream}")).toBe("origin/main");

  // Someone else pushed, which is only known there.
  const other = await mkdtemp(path.join(data, "other-"));
  const theirs = (...args: string[]) => execFileSync("git", ["-C", other, ...args]);
  execFileSync("git", ["clone", "-q", "-b", "main", there, other]);
  theirs("commit", "-q", "--allow-empty", "-m", "Theirs");
  theirs("push", "-q");
  git("commit", "-q", "--allow-empty", "-m", "Mine");
  await expect(commits.push(root)).rejects.toThrow("origin/main has newer commits");
  git("checkout", "-q", "-b", "side", "HEAD~2");
  await expect(commits.push(root, commit!)).rejects.toThrow("committed on another branch");
});

it("can make the very first commit", async () => {
  root = await mkdtemp(path.join(data, "empty-"));
  git("init", "-q");
  const dir = await changed((copy) => put("new.txt", "new\n", copy));
  await commits.commitChange(root, dir, "First");
  expect(git("log", "--format=%s")).toBe("First");
  expect(git("status", "--porcelain")).toBe("");
});

it("commits everything in the folder, whoever changed it", async () => {
  await changed((dir) => put("a.txt", text([0, "ONE"]), dir));
  await put("a.txt", text([0, "ONE"], [8, "mine"]));
  await put("in/new, one.txt", "new\n");
  await rm(path.join(root, "old.txt"));
  await put(".gitignore", "ignored\n");
  await put("ignored", "x");
  await put(".env", "KEY=1\n");
  const plan = await commits.planFolder(root);
  expect(plan.files).toEqual([".env", ".gitignore", "a.txt", "in/new, one.txt", "old.txt"]);
  expect(plan.secret).toEqual([".env"]);

  const files = plan.files.filter((file) => file !== ".env");
  const commit = await commits.commitFiles(root, files, "All of it");
  expect(git("rev-parse", "--short", "HEAD")).toBe(commit);
  expect(git("show", "HEAD:a.txt") + "\n").toBe(text([0, "ONE"], [8, "mine"]));
  expect(git("show", "--name-only", "--format=", "HEAD").split("\n")).toHaveLength(4);
  expect(git("status", "--porcelain")).toBe("?? .env");
});

it("commits only the picked files, and keeps what else is staged", async () => {
  await put("a.txt", text([0, "staged"]));
  await put("other.txt", "other\n");
  git("add", "-A");
  await put("a.txt", text([0, "later"]));
  await commits.commitFiles(root, ["a.txt"], "One file");
  expect(git("show", "HEAD:a.txt") + "\n").toBe(text([0, "later"]));
  expect(git("status", "--porcelain")).toBe("A  other.txt");
  expect((await commits.planFolder(root)).files).toEqual(["other.txt"]);
});

it("keeps links and files that can be run when everything is committed", async () => {
  await put("run.sh", "#!/bin/sh\n");
  await chmod(path.join(root, "run.sh"), 0o755);
  await symlink("a.txt", path.join(root, "link"));
  await commits.commitFiles(root, (await commits.planFolder(root)).files, "Both");
  expect(git("ls-tree", "HEAD", "run.sh")).toContain(process.platform === "win32" ? "100644" : "100755");
  expect(git("ls-tree", "HEAD", "link")).toContain("120000");
  expect(git("status", "--porcelain")).toBe("");
});

it("commits everything in a folder of a repository, and as the very first commit", async () => {
  const top = root;
  await put("app/b.txt", "b\n");
  await put("a.txt", "changed\n");
  root = path.join(top, "app");
  expect((await commits.planFolder(root)).files).toEqual(["b.txt"]);
  await commits.commitFiles(root, ["b.txt"], "Inside");
  expect(git("show", "--name-status", "--format=", "HEAD")).toBe("A\tapp/b.txt");

  root = await mkdtemp(path.join(data, "folder-"));
  git("init", "-q");
  await put("first.txt", "1\n");
  await commits.commitFiles(root, ["first.txt"], "First");
  expect(git("status", "--porcelain")).toBe("");
});

it("never commits a conflict, or a file that has nothing to commit any more", async () => {
  await expect(commits.commitFiles(root, ["a.txt"], "Nothing")).rejects.toThrow("Look again");
  await expect(commits.commitFiles(root, [], "Nothing")).rejects.toThrow("Pick at least one");
  await put("a.txt", "stashed\n");
  git("stash", "-q");
  await put("a.txt", "committed\n");
  git("commit", "-qam", "Mine");
  expect(() => git("stash", "pop", "-q")).toThrow();
  await expect(commits.planFolder(root)).rejects.toThrow("Solve the conflicts in a.txt");
});
