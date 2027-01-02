import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let dir: string;
let folder: string;
beforeEach(async () => {
  vi.resetModules();
  dir = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-without-git-")));
  folder = path.join(dir, "shop");
  const files = {
    ".gitignore": "notes/\n*.local\n!keep.local\n/top.ts\n",
    ".env": "KEY=hidden",
    "notes/todo.md": "mine",
    "keep.local": "yours",
    "top.ts": "mine",
    "src/top.ts": "yours",
    "src/a [1], b.local": "mine",
    "src/.gitignore": "made.ts\n!shared.local\n",
    "src/made.ts": "mine",
    "src/shared.local": "yours",
    "made.ts": "yours",
  };
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(folder, file)), { recursive: true });
    await writeFile(path.join(folder, file), text);
  }
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

const ignored = ["notes", "top.ts", "src/a [1], b.local", "src/made.ts"];

it("keeps what .gitignore lists unread in a folder without git", async () => {
  const { isPrivate, hiddenFromSearch } = await import("../helper/storage/private-files");
  for (const file of [...ignored, "notes/todo.md", ".env"])
    expect(await isPrivate(folder, file), file).toBe(true);
  for (const file of ["keep.local", "src/top.ts", "src/shared.local", "made.ts", "src"])
    expect(await isPrivate(folder, file), file).toBe(false);
  expect((await hiddenFromSearch(folder)).sort()).toEqual([...ignored].sort());
});
it("names a path so that nothing in it breaks the list it is in", async () => {
  const { asPattern } = await import("../helper/claude/session");
  expect(asPattern("src/a [1], b.local")).toBe("/src/a ?1?? b.local".replaceAll(" ", "?"));
});

// Only a Mac has a git that is not really there.
it.skipIf(process.platform !== "darwin")("leaves Apple's stand-in for git alone, unless asked", async () => {
  const log = path.join(dir, "log");
  const make = async (name: string, script: string) => {
    await writeFile(path.join(dir, name), `#!/bin/sh\n${script}\n`);
    await chmod(path.join(dir, name), 0o755);
  };
  await make("xcode-select", `echo asked >> ${log}; exit 2`);
  vi.stubEnv("PATH", `${dir}:/usr/bin:/bin`);
  const { runGit } = await import("../helper/storage/git");
  await expect(runGit(["--version"])).rejects.toThrow("does not have git yet");
  expect(await readFile(log, "utf8")).toBe("asked\n");

  // Installed while the app is open.
  await make("xcode-select", "exit 0");
  expect((await runGit(["--version"])).stdout).toContain("git version");
});
