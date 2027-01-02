import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { needGit, runGit } from "./git";
import { PRIVATE_FILES } from "./private-files";
import { removeAll } from "./files";

const TIME_LIMIT_MS = 120_000;
const MAX_OUTPUT = 10_000_000;

const UNREADABLE =
  "Git is here, but could not read this folder. Run `git status` in your terminal to see why.";

/** Only this first commit is made this way: without the person's hooks or signing, which may wait for an answer. */
const PLAIN = ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false"];

/**
 * Makes a folder without git a repository, with all its files in a first commit. Files that may hold secrets are left
 * out by a list that git keeps to itself, so none of the person's own files change.
 */
export async function startGit(root: string) {
  const git = (...args: string[]) =>
    runGit(["-C", root, ...PLAIN, ...args], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      timeout: TIME_LIMIT_MS,
      maxBuffer: MAX_OUTPUT,
    });
  await needGit();
  if (hasGit(root)) throw new Error(UNREADABLE);

  const made = path.join(root, ".git");
  try {
    await git("init", "-q");
    await mkdir(path.join(made, "info"), { recursive: true });
    await writeFile(path.join(made, "info/exclude"), `${PRIVATE_FILES.join("\n")}\n`);
    await git("add", "-A");
    const known = await git("config", "user.email").catch(() => null);
    // Git wants a name for each commit, and someone new to it has not set one.
    const author = known ? [] : ["-c", "user.name=Jigsaw", "-c", "user.email=jigsaw@localhost"];
    await git(...author, "commit", "-q", "--allow-empty", "-m", "First commit");
  } catch (cause) {
    // It was not there before, so nothing of the person's is in it.
    await removeAll(made);
    throw new Error("Could not start git here. Your files are as they were.", { cause });
  }
}

/** Whether this folder, or one around it, has git, even if git cannot read it now. */
function hasGit(folder: string): boolean {
  const outer = path.dirname(folder);
  return existsSync(path.join(folder, ".git")) || (outer !== folder && hasGit(outer));
}
