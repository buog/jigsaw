import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Board } from "@shared/board";
import { changesSince } from "@shared/changes";
import { dayOf } from "@/lib/day";
import { matters, pullRequestOf, recentCommits, titleOf } from "../helper/storage/commits";
import { board as saved } from "./fixtures";

const { draw, latest, clone } = vi.hoisted(() => ({ draw: vi.fn(), latest: vi.fn(), clone: vi.fn() }));
vi.mock("../helper/drawing/draw", () => ({ draw }));
vi.mock("../helper/storage/commits", async (real) => ({ ...(await real<object>()), latestCommit: latest }));
vi.mock("../helper/storage/repository", async (real) => ({ ...(await real<object>()), clone }));

const id = "acme--shop";
let data: string;
let github: string;
const git = (root: string, ...args: string[]) =>
  execFileSync("git", ["-C", root, "-c", "user.name=a", "-c", "user.email=a@b.co", ...args], {
    encoding: "utf8",
  }).trim();
async function commit(title: string, files: Record<string, string>) {
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(github, file)), { recursive: true });
    await writeFile(path.join(github, file), text);
  }
  git(github, "add", "-A");
  git(github, "commit", "-qm", title);
  return git(github, "rev-parse", "HEAD");
}
/** The parts api and mail quote files of their own. */
const quoting: Record<string, string> = { api: "src/api.ts", mail: "src/mail.ts" };
const boardAt = (sha: string): Board => ({
  ...saved,
  sha,
  parts: saved.parts.map((p) =>
    quoting[p.id] ? { ...p, proof: [{ file: quoting[p.id], quote: "start()", line: 1 }] } : p,
  ),
});
const insideOf = (part: string, sha: string): Board => {
  const proof = { file: quoting[part], quote: "start()", line: 1 };
  return JSON.parse(JSON.stringify({ ...boardAt(sha), name: part }), (key, value) =>
    key === "proof" ? (Array.isArray(value) ? [proof] : proof) : value,
  ) as Board;
};

let boards: typeof import("../helper/storage/boards");
let jobs: typeof import("../helper/drawing/jobs");
let update: typeof import("../helper/drawing/update");
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-update-"));
  vi.stubEnv("BOARD_DATA", path.join(data, "app"));
  clone.mockImplementation(async (_repo: string, dir: string) => {
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    execFileSync("git", ["clone", "-q", "--depth", "20", `file://${github}`, dir]);
    return git(dir, "rev-parse", "HEAD");
  });
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  boards = await import("../helper/storage/boards");
  jobs = await import("../helper/drawing/jobs");
  update = await import("../helper/drawing/update");
  await rm(path.join(data, "app"), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  github = await mkdtemp(path.join(data, "github-"));
  execFileSync("git", ["init", "-q", github]);
  const start = "start()\n";
  const sha = await commit("First", { "src/main.ts": start, "src/api.ts": start, "src/mail.ts": start });
  await clone("", path.join(data, "app/repos", id));
  await boards.saveBoard(id, boardAt(sha));
  await boards.saveBoard(`${id}~api`, insideOf("api", sha));
  await boards.saveBoard(`${id}~mail`, insideOf("mail", sha));
});
async function follow(sha: string, onScreen = id) {
  latest.mockResolvedValue(sha);
  await update.followCode(onScreen, sha);
  await vi.waitFor(() => expect(jobs.isBusy(id)).toBe(false), 5000);
  // The insides come after the project, with a short pause between them.
  await new Promise((next) => setTimeout(next, 100));
  await vi.waitFor(() => expect(jobs.isBusy(id)).toBe(false), 5000);
}

it("does nothing when there is nothing new, or when GitHub cannot be reached", async () => {
  await follow((await boards.loadBoard(id))!.sha);
  latest.mockResolvedValue(null);
  expect(await update.newestCommit(id)).toBeNull();
  expect(jobs.isBusy(id)).toBe(false);
  expect(draw).not.toHaveBeenCalled();
});
it("moves on without Claude when only texts and tests changed", async () => {
  const sha = await commit("Explain it better", { "README.md": "Hello", "tests/a.ts": "x" });
  await follow(sha);
  expect(draw).not.toHaveBeenCalled();
  const now = (await boards.loadBoard(id))!;
  expect(now).toMatchObject({ sha, madeAt: saved.madeAt });
  expect(now.changes).toMatchObject([{ sha, title: "Explain it better", parts: [] }]);
  expect((await boards.loadBoard(`${id}~api`))!.sha).toBe(sha);
});
it("keeps listing what was merged before the last update", async () => {
  await follow(await commit("Second", { "README.md": "a" }));
  await follow(await commit("Third", { "README.md": "b" }));
  const { changes } = (await boards.loadBoard(id))!;
  expect(changes?.map((c) => c.title)).toEqual(["Third", "Second"]);
});
it("shows Claude what changed, and draws again only the insides it touched", async () => {
  const sha = await commit("Retry orders (#12)", {
    "src/api.ts": "start()\nretry()\n",
    ".env": "KEY=hunter2",
  });
  draw.mockImplementation(async ({ sha: at, inside }) => ({
    ...(inside ? insideOf("api", at) : boardAt(at)),
    madeAt: "2026-02-02T00:00:00Z",
  }));
  await follow(sha);
  expect(draw).toHaveBeenCalledTimes(2);
  const { changed } = draw.mock.calls[0][0];
  expect(changed.patch).toContain("+retry()");
  expect(changed.patch).not.toContain("hunter2");
  expect(draw.mock.calls[1][0].inside.part.id).toBe("api");

  const [now, api, mail] = await Promise.all([id, `${id}~api`, `${id}~mail`].map(boards.loadBoard));
  expect(now!.changes).toMatchObject([{ title: "Retry orders", pr: 12, parts: ["api"] }]);
  expect([now, api, mail].map((b) => b!.sha)).toEqual([sha, sha, sha]);
  expect(mail!.madeAt).toBe(saved.madeAt);
  expect(await readFile(path.join(data, "app/repos", id, "src/api.ts"), "utf8")).toContain("retry()");
});
it("leaves insides that nobody is about to see until someone goes there", async () => {
  const { saveSettings } = await import("../helper/storage/settings");
  await saveSettings({ drawAhead: false });
  const sha = await commit("Change", { "src/api.ts": "start()\nmore()\n" });
  draw.mockImplementation(async ({ sha: at, inside }) => (inside ? insideOf("api", at) : boardAt(at)));
  await follow(sha);
  expect(draw).toHaveBeenCalledTimes(1);
  expect((await boards.loadBoard(`${id}~api`))!.sha).not.toBe(sha);
  await follow(sha, `${id}~api`);
  expect(draw).toHaveBeenCalledTimes(2);
  expect((await boards.loadBoard(`${id}~api`))!.sha).toBe(sha);
});
it("tells what was merged even if the update fails, and waits before trying that commit again", async () => {
  const sha = await commit("Break it", { "src/api.ts": "start()\nboom()\n" });
  draw.mockRejectedValue(new Error("Your plan is used up"));
  await follow(sha);
  await follow(sha);
  expect(draw).toHaveBeenCalledTimes(1);
  const now = (await boards.loadBoard(id))!;
  expect(now.sha).not.toBe(sha);
  expect(now.changes?.[0].title).toBe("Break it");
  const later = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31 * 60_000);
  await follow(sha);
  later.mockRestore();
  expect(draw).toHaveBeenCalledTimes(2);
});
it("gives way to a person who asks for a redraw", async () => {
  const sha = await commit("Change", { "src/api.ts": "start()\nmore()\n" });
  draw.mockImplementationOnce(
    ({ signal }) => new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("Stopped")))),
  );
  latest.mockResolvedValue(sha);
  await update.followCode(id, sha);
  await vi.waitFor(() => expect(draw).toHaveBeenCalledTimes(1), 5000);
  draw.mockImplementation(async ({ sha: at }) => boardAt(at));
  jobs.startJob(id);
  await vi.waitFor(() => expect(jobs.isBusy(id)).toBe(false), 5000);
  expect(draw.mock.calls[1][0].changed).toBeUndefined();
  expect((await boards.loadBoard(id))!.sha).toBe(sha);
});
it("names a merge after its pull request, and lists its files", async () => {
  expect(titleOf("Merge pull request #7 from acme/x", "Add refunds\n\nMore")).toBe("Add refunds");
  git(github, "checkout", "-qb", "side");
  await commit("wip", { "src/refund.ts": "x" });
  git(github, "checkout", "-q", "-");
  git(
    github,
    "merge",
    "-q",
    "--no-ff",
    "side",
    "-m",
    "Merge pull request #7 from acme/side",
    "-m",
    "Add refunds",
  );
  expect(await recentCommits(github)).toMatchObject([
    { title: "Add refunds", pr: 7, files: ["src/refund.ts"] },
  ]);
  expect(pullRequestOf("Undo #3 for now")).toBeUndefined();
});
it("knows what can change how a program works", () => {
  for (const file of ["README.md", "package-lock.json", "tests/a.ts", "src/a.test.ts", "logo.png"])
    expect(matters(file), file).toBe(false);
  for (const file of [
    "src/a.ts",
    "package.json",
    "Dockerfile",
    ".github/workflows/deploy.yml",
    "src/latest.ts",
  ])
    expect(matters(file), file).toBe(true);
});
it("lists what came after the last visit", () => {
  const changes = ["c", "b", "a"].map((sha) => ({ sha, title: sha, at: "", parts: [] }));
  expect(changesSince(changes, "a").map((c) => c.sha)).toEqual(["c", "b"]);
  expect(changesSince(changes, "c")).toEqual([]);
  expect(changesSince(changes, "long ago")).toHaveLength(3);
  const joined = [{ ...changes[0], shas: ["c", "b"] }, changes[2]];
  expect(changesSince(joined, "b")).toEqual([joined[0]]);
  expect(changesSince(joined, "c")).toEqual([]);
});
it("says the day in few words", () => {
  const now = new Date(2026, 11, 27, 9);
  expect(dayOf(new Date(2026, 11, 27, 1).toISOString(), now)).toBe("Today");
  expect(dayOf(new Date(2026, 11, 26, 23).toISOString(), now)).toBe("Yesterday");
  expect(dayOf(new Date(2026, 11, 24, 12).toISOString(), now)).toBe("Dec 24");
});
