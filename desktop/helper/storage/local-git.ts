import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const TIME_LIMIT_MS = 15_000;
const PULL_TIME_LIMIT_MS = 120_000;
const ASK_GITHUB_EVERY_MS = 60_000;

/** Nobody is there to type a password, and nothing here may get in the way of git commands the person runs. */
const env = () => ({
  ...process.env,
  GIT_TERMINAL_PROMPT: "0",
  SSH_ASKPASS_REQUIRE: "never",
  GIT_OPTIONAL_LOCKS: "0",
});
const git = (root: string, args: string[], timeout = TIME_LIMIT_MS) =>
  run("git", ["-C", root, "-c", "core.fsmonitor=false", ...args], { env: env(), timeout }).then(
    ({ stdout }) => stdout.trim(),
  );
const ask = (root: string, ...args: string[]) => git(root, args).catch(() => "");

/** The branch someone is on, or the commit if they are on none. */
export const branchOf = async (root: string) =>
  (await ask(root, "symbolic-ref", "--short", "-q", "HEAD")) ||
  (await ask(root, "rev-parse", "--short", "HEAD"));

/** Whether git is halfway through something, such as a rebase, so the code is about to change again. */
export async function isHalfway(root: string) {
  const signs = ["rebase-merge", "rebase-apply", "MERGE_HEAD", "CHERRY_PICK_HEAD"];
  const files = await Promise.all(signs.map((sign) => ask(root, "rev-parse", "--git-path", sign)));
  return files.some((file) => file && existsSync(path.resolve(root, file)));
}

/** What git calls the place a branch was pushed to, or else the usual one. */
export async function remoteOf(root: string) {
  const remote = (await ask(root, "config", `branch.${await branchOf(root)}.remote`)) || "origin";
  return ask(root, "config", `remote.${remote}.url`);
}

/** The commits that were not pushed anywhere yet. */
export const unpushed = async (root: string) =>
  new Set((await ask(root, "rev-list", "HEAD", "--not", "--remotes")).split("\n"));

const asked = new Map<string, { about: string; at: number; answer: Promise<boolean | null> }>();

/**
 * Whether the branch has newer commits where it was pushed. Null if that cannot be told, such as for a branch that was
 * never pushed. Only looks, and downloads nothing.
 */
export async function canPull(root: string): Promise<boolean | null> {
  const [branch, head] = await Promise.all([branchOf(root), ask(root, "rev-parse", "HEAD")]);
  const about = `${branch} ${head}`;
  const known = asked.get(root);
  if (known?.about === about && Date.now() - known.at < ASK_GITHUB_EVERY_MS) return known.answer;
  const answer = lookForNewer(root, branch);
  asked.set(root, { about, at: Date.now(), answer });
  return answer;
}

async function lookForNewer(root: string, branch: string) {
  const [remote, ref] = await Promise.all([
    ask(root, "config", `branch.${branch}.remote`),
    ask(root, "config", `branch.${branch}.merge`),
  ]);
  if (!remote || !ref) return null;
  const there = /^[0-9a-f]{40,64}/.exec(await ask(root, "ls-remote", "--", remote, ref))?.[0];
  if (!there) return null;
  // Git fails too if it has never seen that commit, and then it is newer for sure.
  return git(root, ["merge-base", "--is-ancestor", there, "HEAD"]).then(
    () => false,
    () => true,
  );
}

/** Gets the newer commits, only if that needs no merge. Git itself refuses to overwrite unfinished work. */
export async function pull(root: string) {
  asked.delete(root);
  try {
    await git(root, ["pull", "-q", "--ff-only"], PULL_TIME_LIMIT_MS);
  } catch (e) {
    const text = String((e as { stderr?: string }).stderr || e);
    if (/would be overwritten|unstaged|uncommitted/i.test(text))
      throw new Error("Your unfinished changes are in the way. Commit or stash them, then pull again.", {
        cause: e,
      });
    if (/fast-forward|diverg/i.test(text))
      throw new Error("Your branch has commits of its own. Merge or rebase it yourself, then come back.", {
        cause: e,
      });
    throw new Error("Could not pull. Try it in your terminal to see why.", { cause: e });
  }
}
