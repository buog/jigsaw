import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import type { Board } from "@shared/board";
import { parseDiff } from "@shared/diff";
import { changePage, githubPage } from "@shared/github";
import type { News } from "@shared/changes";
import { board as saved } from "./fixtures";

const { draw, groupCommits } = vi.hoisted(() => ({ draw: vi.fn(), groupCommits: vi.fn() }));
vi.mock("../helper/drawing/draw", () => ({ draw }));
vi.mock("../helper/claude/group-commits", () => ({ groupCommits }));

const all: string[] = [];
let folder: string;
let id: string;
const git = (root: string, ...args: string[]) =>
  execFileSync("git", ["-C", root, "-c", "user.name=a", "-c", "user.email=a@b.co", ...args], {
    encoding: "utf8",
    stdio: "pipe",
  }).trim();
async function commit(title: string, code: string, root = folder) {
  await writeFile(path.join(root, "src/api.ts"), code);
  git(root, "add", "-A");
  git(root, "commit", "-qm", title);
}
const drawn = (quote: string, madeAt: string): Board => ({
  ...saved,
  madeAt,
  parts: saved.parts.map((p) =>
    p.id === "api" ? { ...p, proof: [{ file: "src/api.ts", quote, line: 1 }] } : p,
  ),
});

let boards: typeof import("../helper/storage/boards");
let jobs: typeof import("../helper/drawing/jobs");
let news: typeof import("../helper/drawing/news");
beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  groupCommits.mockRejectedValue(new Error("Not signed in"));
  const dir = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-folder-")));
  all.push(dir);
  vi.stubEnv("BOARD_DATA", path.join(dir, "app"));
  boards = await import("../helper/storage/boards");
  jobs = await import("../helper/drawing/jobs");
  news = await import("../helper/drawing/news");
  const github = path.join(dir, "github.git");
  folder = path.join(dir, "shop");
  await mkdir(path.join(folder, "src"), { recursive: true });
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", github]);
  execFileSync("git", ["init", "-q", "-b", "main", folder]);
  // What the rest of the board quotes.
  await writeFile(path.join(folder, "src/main.ts"), "start()\n");
  await commit("First", "first()\n");
  await commit("Second", "first()\ntwo()\n");
  git(folder, "remote", "add", "origin", github);
  git(folder, "push", "-qu", "origin", "main");
  const { addFolder } = await import("../helper/storage/folders");
  id = await addFolder(folder);
  await boards.saveBoard(id, {
    ...drawn("first()", "2026-01-01T00:00:00Z"),
    sha: git(folder, "rev-parse", "HEAD"),
  });
});
afterAll(async () => {
  vi.unstubAllEnvs();
  for (const dir of all) await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const newsOf = async (board: string, follow: boolean) => (await news.newsOf(board, follow)) as News;
async function look(follow = true) {
  await news.newsOf(id, follow);
  await vi.waitFor(() => expect(jobs.isBusy(id)).toBe(false), 5000);
  return await newsOf(id, false);
}

it("tells the branch, its changes and that it is the latest", async () => {
  expect(await look()).toMatchObject({
    branch: "main",
    status: "latest",
    updating: false,
    changes: [{ title: "Second", parts: ["api"] }],
  });
  expect(draw).not.toHaveBeenCalled();
});
it("follows a checkout, and coming back brings the old board back without Claude", async () => {
  git(folder, "checkout", "-qb", "feature");
  await commit("Rename it", "primero()\n");
  draw.mockResolvedValue(drawn("primero()", "2026-02-02T00:00:00Z"));
  expect(await look()).toMatchObject({ branch: "feature", changes: [{ title: "Rename it" }, {}] });
  expect(draw).toHaveBeenCalledTimes(1);
  expect(draw.mock.calls[0][0].changed.patch).toContain("+primero()");
  expect((await boards.loadBoard(id))!.madeAt).toContain("2026-02-02");

  git(folder, "checkout", "-q", "main");
  await look();
  expect((await boards.loadBoard(id))!.madeAt).toContain("2026-01-01");
  git(folder, "checkout", "-q", "feature");
  await look();
  expect((await boards.loadBoard(id))!.madeAt).toContain("2026-02-02");
  expect(draw).toHaveBeenCalledTimes(1);
});
it("switches from the app, but not while the project is being drawn", async () => {
  git(folder, "branch", "feature");
  let stopped = false;
  draw.mockImplementation(
    ({ signal }) =>
      new Promise((_, no) => signal.addEventListener("abort", () => no(new Error(String((stopped = true)))))),
  );
  await commit("Third", "three()\n");
  await news.newsOf(id, true);
  await vi.waitFor(() => expect(draw).toHaveBeenCalled());
  await news.goToBranch(id, "feature");
  expect(stopped).toBe(true);
  expect(await look()).toMatchObject({ branch: "feature", updating: false });

  void jobs.startJob(id);
  await vi.waitFor(() => expect(draw).toHaveBeenCalledTimes(2));
  await expect(news.goToBranch(id, "main")).rejects.toThrow("still drawing");
  jobs.cancelJob(id);
});
it("only tells that the board is behind when it may not follow", async () => {
  await commit("Third", "first()\nthree()\n");
  expect(await look(false)).toMatchObject({ status: "behind", changes: [{ title: "Third" }, {}] });
  expect(draw).not.toHaveBeenCalled();
});
it("waits while a rebase is halfway", async () => {
  await commit("Third", "first()\nthree()\n");
  await mkdir(path.join(folder, ".git/rebase-merge"));
  expect(await look()).toMatchObject({ status: "unknown" });
  expect(draw).not.toHaveBeenCalled();
});

/** Someone else pushes to GitHub. */
async function teammate(code: string) {
  const other = path.join(path.dirname(folder), "teammate");
  execFileSync("git", ["clone", "-q", path.join(path.dirname(folder), "github.git"), other]);
  await commit("From a teammate", code, other);
  git(other, "push", "-q");
}
it("offers to pull, and pulls only when asked", async () => {
  await teammate("first()\ntwo()\nthree()\n");
  expect(await look()).toMatchObject({ status: "pull" });
  expect(await readFile(path.join(folder, "src/api.ts"), "utf8")).not.toContain("three()");

  draw.mockResolvedValue(drawn("first()", "2026-03-03T00:00:00Z"));
  await news.catchUp(id);
  expect(await look()).toMatchObject({ status: "latest", changes: [{ title: "From a teammate" }, {}] });
  expect(await readFile(path.join(folder, "src/api.ts"), "utf8")).toContain("three()");
});
it("never pulls over unfinished work or into a branch that went its own way", async () => {
  await teammate("first()\ntwo()\nthree()\n");
  await writeFile(path.join(folder, "src/api.ts"), "first()\nunfinished()\n");
  await expect(news.catchUp(id)).rejects.toThrow("unfinished changes");
  expect(await readFile(path.join(folder, "src/api.ts"), "utf8")).toContain("unfinished()");

  await commit("My own", "first()\nmine()\n");
  draw.mockResolvedValue(drawn("first()", "2026-03-03T00:00:00Z"));
  await look();
  await expect(news.catchUp(id)).rejects.toThrow("commits of its own");
});
it("lists inside a part only what touched it", async () => {
  const inside = `${id}~api`;
  await boards.saveBoard(inside, {
    ...drawn("first()", "2026-01-01T00:00:00Z"),
    sha: git(folder, "rev-parse", "HEAD"),
  });
  await writeFile(path.join(folder, "src/main.ts"), "start()\nmore()\n");
  git(folder, "commit", "-qam", "Elsewhere");
  const now = await newsOf(inside, false);
  expect(now.changes.map((c) => c.title)).toEqual(["Elsewhere", "Second"]);
  expect(now.inside?.find((c) => c.title === "Second")?.parts).toEqual(["api"]);
  expect(now.inside?.find((c) => c.title === "Elsewhere")?.parts).not.toContain("api");
});
it("says it is updating only while the board on screen is old", async () => {
  const inside = `${id}~api`;
  await boards.saveBoard(inside, { ...drawn("first()", "2026-01-01T00:00:00Z"), sha: "old" });
  let finish: (made: Board) => void = () => {};
  draw.mockImplementation(() => new Promise<Board>((resolve) => (finish = resolve)));
  await news.newsOf(inside, true);
  await vi.waitFor(() => expect(draw).toHaveBeenCalled());
  expect((await newsOf(inside, false)).updating).toBe(true);
  expect((await newsOf(id, false)).updating).toBe(false);
  finish({ ...drawn("first()", "2026-02-02T00:00:00Z"), sha: git(folder, "rev-parse", "HEAD") });
  await vi.waitFor(() => expect(jobs.isBusy(id)).toBe(false));
  expect((await newsOf(inside, false)).updating).toBe(false);
});
it("reads what one commit changed, without secrets", async () => {
  const { changedIn } = await import("../helper/storage/commits");
  await writeFile(path.join(folder, ".env"), "KEY=hidden\n");
  await writeFile(path.join(folder, "src/a.ts"), "a()\n");
  git(folder, "add", "-Af");
  await commit("Third", "first()\nthree()\n");
  await commit("Fourth", "first()\nfour()\n");
  const [before, sha] = [git(folder, "rev-parse", "HEAD~2"), git(folder, "rev-parse", "HEAD~1")];
  const { patch } = (await changedIn(folder, before, sha, new Set(["src/api.ts"])))!;
  expect(patch).toContain("+three()");
  expect(patch).not.toContain("four()");
  expect(patch).not.toContain("hidden");
  expect(patch.indexOf("src/api.ts")).toBeLessThan(patch.indexOf("src/a.ts"));
  // Whatever the person has set for git.
  git(folder, "config", "diff.noprefix", "true");
  git(folder, "config", "color.ui", "always");
  const files = parseDiff((await changedIn(folder, before, sha, new Set()))!.patch);
  expect(files).toMatchObject([
    { file: "src/a.ts", state: "added", added: 1, removed: 0 },
    { file: "src/api.ts", state: "changed", added: 1, removed: 1 },
  ]);
  expect(await changedIn(folder, "--output=x", sha, new Set())).toBeNull();
});
it("knows a file that a commit made from one it moved", async () => {
  const { filesAddedIn } = await import("../helper/storage/commits");
  await writeFile(path.join(folder, "src/new.ts"), "brand()\nnew()\n");
  git(folder, "mv", "src/main.ts", "src/moved.ts");
  await commit("Move", "first()\ntwo()\n");
  const made = await filesAddedIn(
    folder,
    git(folder, "rev-parse", "HEAD~1"),
    git(folder, "rev-parse", "HEAD"),
  );
  expect([...made]).toEqual(["src/new.ts"]);
});
it("shows only what is different in a file that moved, and nothing from one that was private", async () => {
  const { changedIn } = await import("../helper/storage/commits");
  const long = Array.from({ length: 20 }, (_, i) => `line(${i})\n`).join("");
  await writeFile(path.join(folder, "src/main.ts"), long);
  await writeFile(path.join(folder, ".env"), `${long}KEY=hidden\n`);
  git(folder, "add", "-Af");
  await commit("Long", "first()\n");
  git(folder, "mv", "src/main.ts", "src/moved.ts");
  await writeFile(path.join(folder, "src/moved.ts"), `${long}more()\n`);
  git(folder, "mv", ".env", "src/settings.ts");
  await commit("Move", "first()\nsecond()\n");
  const [before, sha] = [git(folder, "rev-parse", "HEAD~1"), git(folder, "rev-parse", "HEAD")];
  const { patch } = (await changedIn(folder, before, sha, new Set(["src/moved.ts"])))!;
  expect(parseDiff(patch).find(({ file }) => file === "src/moved.ts")).toMatchObject({
    added: 1,
    removed: 0,
  });
  expect(patch).not.toContain("hidden");
});
it("links a change to GitHub only once it was pushed there", async () => {
  await commit("Mine", "first()\ntwo()\nmine()\n");
  const { changes, site } = await newsOf(id, false);
  expect(changes.map(({ title, local }) => [title, local])).toEqual([
    ["Mine", true],
    ["Second", undefined],
  ]);
  // The test pushes to a folder, not to GitHub.
  expect(site).toBeUndefined();
});
it("finds the page of a repository on GitHub, without any password in the address", () => {
  for (const remote of [
    "https://github.com/acme/shop.git",
    "https://me:token@github.com/acme/shop",
    "git@github.com:acme/shop.git",
    "ssh://git@github.com/acme/shop.git",
  ])
    expect(githubPage(remote), remote).toBe("https://github.com/acme/shop");
  for (const remote of [
    "",
    "/tmp/github.git",
    "https://gitlab.com/acme/shop",
    "https://evil.com/github.com/a/b",
  ])
    expect(githubPage(remote), remote).toBeNull();
  const page = (more: object) => changePage("https://github.com/acme/shop", { sha: "abc", ...more });
  expect([page({}), page({ pr: 7 }), page({ since: "aaa" })]).toEqual([
    "https://github.com/acme/shop/commit/abc",
    "https://github.com/acme/shop/pull/7",
    "https://github.com/acme/shop/compare/aaa...abc",
  ]);
});
it("shows commits that belong together as one change, and asks about each only once", async () => {
  const titles = async (follow = true) =>
    (await newsOf(id, follow)).changes.map(({ title, shas = [] }) => [title, shas.length]);
  const settled = () => vi.waitFor(async () => expect((await newsOf(id, false)).sorting).toBe(false));
  const together = (title: string, count: number) =>
    groupCommits.mockImplementationOnce(async (_root, _summary, commits: { sha: string }[]) => [
      { title, shas: commits.slice(0, count).map(({ sha }) => sha) },
      ...commits.slice(count).map(({ sha }) => ({ title: "Older", shas: [sha] })),
    ]);
  await commit("wip", "first()\ntwo()\nthree()\n");
  // Until they are sorted, and whenever Claude cannot, commits are listed as they are.
  expect(await titles()).toEqual([
    ["wip", 0],
    ["Second", 0],
  ]);
  await settled();
  await titles();
  expect(groupCommits).toHaveBeenCalledTimes(1);

  await commit("fix wip", "first()\ntwo()\nthree(3)\n");
  together("Counts to three", 2);
  await titles();
  await settled();
  expect(await titles()).toEqual([
    ["Counts to three", 2],
    ["Older", 0],
  ]);
  expect(groupCommits).toHaveBeenCalledTimes(2);
  const [change] = (await newsOf(id, false)).changes;
  expect([change.before, change.sha]).toEqual([
    git(folder, "rev-parse", "HEAD~2"),
    git(folder, "rev-parse", "HEAD"),
  ]);

  // A later fix joins the change, and Claude is told how it is listed now.
  await commit("fix again", "first()\ntwo()\nthree(3, 3)\n");
  together("Counts to three", 3);
  await titles();
  await settled();
  expect(await titles()).toEqual([
    ["Counts to three", 3],
    ["Older", 0],
  ]);
  expect(groupCommits.mock.calls[2][2]).toMatchObject([
    { title: "fix again", shownAs: undefined },
    { title: "fix wip", shownAs: "Counts to three" },
    { title: "wip", shownAs: "Counts to three" },
  ]);
  // On an older commit, what was sorted then still counts.
  git(folder, "checkout", "-q", "HEAD~1");
  expect(await titles(false)).toEqual([
    ["Counts to three", 2],
    ["Older", 0],
  ]);
});
