import { execFile } from "node:child_process";
import { lstat, mkdir, readFile, realpath, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { needGit, runGit } from "./git";
import { REPOS_DIR } from "./paths";

const run = promisify(execFile);
const CLONE_TIMEOUT_MS = 180_000;
const MAX_FILE_CHARS = 2_000_000;

/**
 * Downloads the latest commit, with a few before it, into `dir`, replacing what is there, and returns its hash.
 * Symlinks become plain files, so a repository cannot point outside itself.
 */
export async function clone(repo: string, dir: string) {
  await needGit();
  await mkdir(REPOS_DIR, { recursive: true });
  await rm(dir, { recursive: true, force: true });

  const flags = ["--depth", "20", "-c", "core.symlinks=false"];
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_LFS_SKIP_SMUDGE: "1" };
  const options = { env, timeout: CLONE_TIMEOUT_MS };
  try {
    await run("gh", ["repo", "clone", repo, dir, "--", ...flags], options).catch((e) => {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      return runGit(["clone", ...flags, `https://github.com/${repo}.git`, dir], options);
    });
  } catch (e) {
    throw explainCloneError(repo, e);
  }

  const { stdout } = await runGit(["-C", dir, "rev-parse", "HEAD"]);
  return stdout.trim();
}

function explainCloneError(repo: string, e: unknown) {
  const text = String((e as { stderr?: string }).stderr || e);
  if (/not resolve to a Repository|not found/i.test(text))
    return new Error(`Could not find ${repo}. Check the name, and that your GitHub login can see it.`);
  if (/auth|login/i.test(text))
    return new Error("GitHub asked for a login. Run `gh auth login` in a terminal, then try again.");
  return new Error(`Could not download ${repo}. Check your connection and try again.`);
}

/** The real path of a file inside `root`, or null if it is missing or escapes. */
export async function resolveInside(root: string, file: string) {
  try {
    const base = await realpath(root);
    const full = await realpath(path.resolve(base, file));
    return full === base || full.startsWith(base + path.sep) ? full : null;
  } catch {
    return null;
  }
}

/** Where a file that may not exist yet goes, or null if that is outside `root` or behind a link. */
export async function resolveForWriting(root: string, file: string) {
  const base = await realpath(root);
  const full = path.resolve(base, file);
  if (!full.startsWith(base + path.sep)) return null;
  // The folders it is in may not exist either.
  for (let at = full; at !== base; at = path.dirname(at)) {
    const found = await lstat(at).catch(() => null);
    if (found?.isSymbolicLink()) return null;
  }
  return full;
}

export async function readInside(root: string, file: string) {
  const full = await resolveInside(root, file);
  if (!full || full.includes(`${path.sep}.git${path.sep}`)) return null;
  const text = await readFile(full, "utf8").catch(() => null);
  return text && text.length < MAX_FILE_CHARS ? text : null;
}
