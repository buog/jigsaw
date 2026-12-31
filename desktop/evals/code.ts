import { execFile } from "node:child_process";
import { access, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { COMMIT } from "./cases";

const run = promisify(execFile);
const REPO = path.resolve(import.meta.dirname, "../..");
const git = (dir: string, ...args: string[]) =>
  run("git", ["-C", dir, ...args], { maxBuffer: 64_000_000 }).then(({ stdout }) => stdout);

/** Outside this repository, or Claude Code would also load the CLAUDE.md above it. */
export async function workplace() {
  const place = path.join(await realpath(tmpdir()), "jigsaw-evals");
  await mkdir(place, { recursive: true });
  return place;
}

/** The code at the commit that the questions are about, ready to run its tests. */
export async function original(place: string) {
  const dir = path.join(place, COMMIT.slice(0, 7), "jigsaw");
  const ready = path.join(path.dirname(dir), "ready");
  if (await access(ready).then(() => true, () => false)) return dir; // prettier-ignore
  await rm(path.dirname(dir), { recursive: true, force: true });
  await run("git", ["clone", "-q", "--no-hardlinks", REPO, dir]);
  await git(dir, "checkout", "-q", "-B", "main", COMMIT);
  await git(dir, "remote", "set-url", "origin", "https://github.com/buog/jigsaw.git");
  for (const modules of ["node_modules", "desktop/node_modules"])
    await run("cp", ["-Rc", path.join(REPO, modules), path.join(dir, modules)]);
  await writeFile(ready, "");
  return dir;
}

/** A copy for one run, always called the same, as Claude sees its name. */
export async function copyFor(place: string, from: string, name: string) {
  const dir = path.join(place, "runs", name, "jigsaw");
  await rm(path.dirname(dir), { recursive: true, force: true });
  await mkdir(path.dirname(dir), { recursive: true });
  await run("cp", ["-Rc", from, dir]);
  return { dir, done: () => rm(path.dirname(dir), { recursive: true, force: true }) };
}

export async function diffOf(dir: string) {
  await git(dir, "add", "-A", "-N");
  return git(dir, "diff");
}

const HOURS = `import { expect, it } from "vitest";
import { tookSoFar } from "../src/features/chat/doing";
it("shows hours", () => {
  expect([3903, 7200 + 60 * 9 + 5].map((s) => tookSoFar(0, s * 1000))).toEqual(["1h 5m", "2h 9m"]);
  expect([18, 125, 3599].map((s) => tookSoFar(0, s * 1000))).toEqual(["18s", "2m 5s", "59m 59s"]);
});
`;

/** Whether the change does what was asked, and whether everything else still passes. */
export async function checkChange(dir: string) {
  const desktop = path.join(dir, "desktop");
  const passes = (command: string, ...args: string[]) =>
    run(command, args, { cwd: desktop, maxBuffer: 64_000_000 }).then(
      () => true,
      () => false,
    );
  const project = (await passes("npm", "run", "typecheck")) && (await passes("npm", "test"));
  await writeFile(path.join(desktop, "tests/hours.test.ts"), HOURS);
  return { works: await passes("npx", "vitest", "run", "tests/hours.test.ts"), project };
}
