import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { isPrivate } from "./private-files";

const run = promisify(execFile);
const TIME_LIMIT_MS = 30_000;
const MAX_OUTPUT = 64_000_000;
const MAX_PATCH_CHARS = 60_000;
/** Each is checked for secrets by a program of its own. */
const MAX_FILES_SHOWN = 200;

const git = (root: string, ...args: string[]) =>
  run("git", ["-C", root, "-c", "core.quotepath=false", ...args], {
    timeout: TIME_LIMIT_MS,
    maxBuffer: MAX_OUTPUT,
  }).then(({ stdout }) => stdout);

/** The newest commit on GitHub, or null if that cannot be told now, such as without internet. */
export async function latestCommit(repo: string): Promise<string | null> {
  const options = { env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }, timeout: TIME_LIMIT_MS };
  const { stdout } = await run("gh", ["api", `repos/${repo}/commits/HEAD`, "--jq", ".sha"], options)
    .catch(() => run("git", ["ls-remote", `https://github.com/${repo}.git`, "HEAD"], options))
    .catch(() => ({ stdout: "" }));
  return /^[0-9a-f]{40}/.exec(stdout)?.[0] ?? null;
}

/** What differs between two copies of a repository. */
export type Changed = { files: string[]; patch: string };

/**
 * Null if the copies cannot be compared, and then everything may have changed. Git no longer knows what came before
 * the old commit after this, so read the recent commits first.
 */
export async function compare(oldRoot: string, newRoot: string): Promise<Changed | null> {
  try {
    // The old copy has the old commit for sure. GitHub may not, after a forced push.
    await git(newRoot, "fetch", "-q", "--depth", "1", oldRoot, "HEAD");
    const before = (await git(newRoot, "rev-parse", "FETCH_HEAD")).trim();
    const names = await git(newRoot, "diff", "--no-renames", "--name-only", "-z", before, "HEAD");
    const files = names.split("\0").filter(Boolean);
    const candidates = files.filter(matters).slice(0, MAX_FILES_SHOWN);
    const secret = await Promise.all(candidates.map((file) => isPrivate(newRoot, file)));
    const shown = candidates.filter((_, i) => !secret[i]);
    const patch = shown.length
      ? await git(
          newRoot,
          "diff",
          "--no-renames",
          "--no-ext-diff",
          "--no-textconv",
          before,
          "HEAD",
          "--",
          ...shown.map((f) => `:(literal)${f}`),
        )
      : "";
    return {
      files,
      patch: patch.length > MAX_PATCH_CHARS ? `${patch.slice(0, MAX_PATCH_CHARS)}\n(cut off here)` : patch,
    };
  } catch {
    return null;
  }
}

const NO_CODE = [
  /\.(md|mdx|txt|png|jpe?g|gif|svg|ico|webp|snap|lock)$/i,
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|go\.sum|LICENSE|CHANGELOG[^/]*)$/i,
  /(^|\/)(tests?|__tests__|__snapshots__|e2e)\//i,
  /[._-](test|spec)\.[a-z]+$/i,
];
/** Whether a change to this file could change how the program works. */
export const matters = (file: string) => !NO_CODE.some((pattern) => pattern.test(file));

export type Commit = { sha: string; title: string; at: string; files: string[] };

/** What was merged or committed lately, newest first. */
export async function recentCommits(root: string): Promise<Commit[]> {
  const format = "%x1e%H%x1f%P%x1f%cI%x1f%s%x1f%b%x1f";
  const log = await git(root, "log", "--first-parent", "-m", "--name-only", `--format=${format}`).catch(
    () => "",
  );
  return log
    .split("\x1e")
    .slice(1)
    .flatMap((entry) => {
      const [sha, parents, at, subject, body, files] = entry.split("\x1f");
      // Where the downloaded history begins, a commit seems to have added every file.
      if (!parents) return [];
      return { sha, title: titleOf(subject, body), at, files: files.split("\n").filter(Boolean) };
    });
}

/** GitHub's own wording for a merge says nothing. The title of the pull request is the line below it. */
export function titleOf(subject: string, body: string) {
  const merged = /^Merge pull request #\d+/.test(subject) && body.trim().split("\n")[0];
  return (merged || subject).replace(/\s*\(#\d+\)$/, "");
}
