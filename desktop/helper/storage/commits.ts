import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { runGit } from "./git";
import { isPrivate } from "./private-files";

const run = promisify(execFile);
const TIME_LIMIT_MS = 30_000;
const MAX_OUTPUT = 64_000_000;
const MAX_COMMITS = "30";
/** What Claude is given to read. */
export const MAX_PATCH_CHARS = 60_000;
/** What a person can look through. */
const MAX_CHANGE_CHARS = 400_000;
/** Each is checked for secrets by a program of its own. */
const MAX_FILES_SHOWN = 200;

const git = (root: string, ...args: string[]) =>
  runGit(["-C", root, "-c", "core.quotepath=false", "-c", "core.fsmonitor=false", ...args], {
    // Never in the way of git commands that the person runs.
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" },
    timeout: TIME_LIMIT_MS,
    maxBuffer: MAX_OUTPUT,
  }).then(({ stdout }) => stdout);

/** The newest commit on GitHub, or null if that cannot be told now, such as without internet. */
export async function latestCommit(repo: string): Promise<string | null> {
  const options = { env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }, timeout: TIME_LIMIT_MS };
  const { stdout } = await run("gh", ["api", `repos/${repo}/commits/HEAD`, "--jq", ".sha"], options)
    .catch(() => runGit(["ls-remote", `https://github.com/${repo}.git`, "HEAD"], options))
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
    return await changedSince(newRoot, (await git(newRoot, "rev-parse", "FETCH_HEAD")).trim());
  } catch {
    return null;
  }
}

/** Anything else could be read as an option. */
export const isCommit = (sha: string) => /^[0-9a-f]{40,64}$/.test(sha);

/** What is different in a folder from how it was at a commit. Null if that commit is gone. */
export const changedSince = (root: string, before: string) => difference(root, [before]);

/** A file as it was at a commit. Null if it was not there, or is private. */
export async function fileAt(root: string, sha: string, file: string): Promise<string | null> {
  const climbs = file.startsWith("/") || file.split("/").includes("..");
  if (!isCommit(sha) || climbs || (await isPrivate(root, file))) return null;
  // From the folder itself, which may be only a part of the repository.
  return git(root, "show", `${sha}:./${file}`).catch(() => null);
}

/** What one commit changed. What it did to the files in `first` comes first, since the end may be cut off. */
export const changedIn = (root: string, before: string, sha: string, first: Set<string>) =>
  difference(root, [before, sha], { first, most: MAX_CHANGE_CHARS, followMoves: true });

/** A file that moved and changed a little is still the same file. */
const FIND_MOVES = "--find-renames=30%";
/** Read by code, so it must look the same whatever the person has set for git. */
const PLAIN_DIFF = ["--no-ext-diff", "--no-textconv", "--no-color", "--src-prefix=a/", "--dst-prefix=b/"];

type Options = {
  first?: Set<string>;
  most?: number;
  followMoves?: boolean;
  /** Also docs, tests and other files that cannot change how the program works. */
  everything?: boolean;
  /** Only this file, or what is in this folder. */
  only?: string;
};

async function difference(root: string, between: string[], options: Options = {}): Promise<Changed | null> {
  if (!between.every(isCommit)) return null;
  const { first = new Set(), most = MAX_PATCH_CHARS, followMoves, everything, only } = options;
  const moves = followMoves ? FIND_MOVES : "--no-renames";
  const diff = (...args: string[]) => git(root, "diff", moves, "--relative", ...args);
  const patchOf = (touched: Touched[]) =>
    touched.length
      ? diff(
          ...PLAIN_DIFF,
          ...between,
          "--",
          ...touched.flatMap((names) => names.map((name) => `:(literal)${name}`)),
        )
      : "";
  try {
    const touched = touchedFiles(await diff("--name-status", "-z", ...between));
    const candidates = touched
      .filter(([file]) => everything || matters(file))
      .filter(([file]) => !only || isIn(only, file))
      .sort(([a], [b]) => Number(first.has(b)) - Number(first.has(a)))
      .slice(0, MAX_FILES_SHOWN);
    // What moved out of a private file is private too.
    const secret = await Promise.all(
      candidates.map(async (names) =>
        (await Promise.all(names.map((name) => isPrivate(root, name)))).some(Boolean),
      ),
    );
    const shown = candidates.filter((_, i) => !secret[i]);
    const patches = [
      shown.filter(([file]) => first.has(file)),
      shown.filter(([file]) => !first.has(file)),
    ].map(patchOf);
    const patch = (await Promise.all(patches)).join("");
    return { files: touched.map(([file]) => file), patch: cut(patch, most) };
  } catch {
    return null;
  }
}

/** A file, and what it was called before if it moved. */
type Touched = [file: string] | [file: string, from: string];

/** Reads `--name-status -z`: a letter and a name, or two names for a file that moved. */
function touchedFiles(status: string): Touched[] {
  const fields = status.split("\0");
  const touched: Touched[] = [];
  for (let i = 0; i + 1 < fields.length;) {
    const moved = /^[RC]/.test(fields[i]);
    touched.push(moved ? [fields[i + 2], fields[i + 1]] : [fields[i + 1]]);
    i += moved ? 3 : 2;
  }
  return touched;
}

export const cut = (patch: string, most: number) =>
  patch.length > most ? `${patch.slice(0, most)}\n(cut off here)` : patch;

/** The files that a commit made. Those it only moved are not new. */
export async function filesAddedIn(root: string, before: string, sha: string): Promise<Set<string>> {
  if (![before, sha].every(isCommit)) return new Set();
  const args = ["diff", FIND_MOVES, "--diff-filter=A", "--relative", "--name-only", "-z", before, sha];
  return new Set((await git(root, ...args).catch(() => "")).split("\0").filter(Boolean));
}

/** The files a commit touched. */
export async function filesIn(root: string, before: string, sha: string): Promise<string[]> {
  if (![before, sha].every(isCommit)) return [];
  const names = await git(root, "diff", "--no-renames", "--relative", "--name-only", "-z", before, sha).catch(
    () => "",
  );
  return names.split("\0").filter(Boolean);
}

const NO_CODE = [
  /\.(md|mdx|txt|png|jpe?g|gif|svg|ico|webp|snap|lock)$/i,
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|go\.sum|LICENSE|CHANGELOG[^/]*)$/i,
  /(^|\/)(tests?|__tests__|__snapshots__|e2e)\//i,
  /[._-](test|spec)\.[a-z]+$/i,
];
/** Whether a change to this file could change how the program works. */
export const matters = (file: string) => !NO_CODE.some((pattern) => pattern.test(file));

export type Commit = { sha: string; before: string; title: string; pr?: number; at: string; files: string[] };

/** What was merged or committed lately, newest first. */
export async function recentCommits(root: string): Promise<Commit[]> {
  const format = "%x1e%H%x1f%P%x1f%cI%x1f%s%x1f%b%x1f";
  const log = await git(
    root,
    "log",
    "-n",
    MAX_COMMITS,
    "--first-parent",
    "-m",
    "--relative",
    "--name-only",
    `--format=${format}`,
  ).catch(() => "");
  return log
    .split("\x1e")
    .slice(1)
    .flatMap((entry) => {
      const [sha, parents, at, subject, body, files] = entry.split("\x1f");
      // Where the downloaded history begins, a commit seems to have added every file.
      if (!parents) return [];
      return {
        sha,
        before: parents.split(" ")[0],
        title: titleOf(subject, body),
        pr: pullRequestOf(subject),
        at,
        files: files.split("\n").filter(Boolean),
      };
    });
}

/** GitHub's own wording for a merge says nothing. The title of the pull request is the line below it. */
export function titleOf(subject: string, body: string) {
  const merged = /^Merge pull request #\d+/.test(subject) && body.trim().split("\n")[0];
  return (merged || subject).replace(/\s*\(#\d+\)$/, "");
}

/** GitHub puts the number in a merge, and at the end of a pull request that became one commit. */
export function pullRequestOf(subject: string) {
  const [, merged, squashed] = /^Merge pull request #(\d+)|\(#(\d+)\)$/.exec(subject) ?? [];
  return Number(merged ?? squashed) || undefined;
}

/** Whether this is the file or folder itself, or in it. */
const isIn = (place: string, file: string) =>
  file === place || file.startsWith(`${place.replace(/\/$/, "")}/`);

export type Entry = { sha: string; at: string; by: string; message: string };

/** The history as git tells it, newest first, or only the commits that touched one file or folder. */
export async function history(root: string, count: number, file?: string): Promise<Entry[]> {
  const log = await git(
    root,
    "log",
    "-n",
    String(count),
    "--format=%x1e%H%x1f%cI%x1f%an%x1f%B",
    "--",
    file ? `:(literal)${file}` : ".",
  );
  return log
    .split("\x1e")
    .slice(1)
    .map((entry) => {
      const [sha, at, by, message] = entry.split("\x1f");
      return { sha, at, by, message: message.trim() };
    });
}

/** Claude Code cuts what a tool says at about 25,000 tokens, and does not tell what was left out. */
const TO_READ = { everything: true, most: 40_000 };
const SHORT_OR_WHOLE = /^[0-9a-f]{4,64}$/;
/** What one commit changed in all files but private ones. Null if it is not there, or what came before it is not. */
export async function commitAt(root: string, sha: string, only?: string): Promise<(Entry & Changed) | null> {
  if (!SHORT_OR_WHOLE.test(sha)) return null;
  const about = await git(root, "log", "-1", "--format=%H%x1f%P%x1f%cI%x1f%an%x1f%B", sha, "--").catch(
    () => "",
  );
  const [whole, parents, at, by, message] = about.split("\x1f");
  if (!whole) return null;
  const before = parents.split(" ")[0];
  if (!before && (await git(root, "rev-parse", "--is-shallow-repository")).trim() === "true") return null;
  // The first commit is compared with nothing at all.
  const from = before || (await git(root, "hash-object", "-t", "tree", "/dev/null")).trim();
  const changed = await difference(root, [from, whole], { ...TO_READ, followMoves: true, only });
  return changed && { sha: whole, at, by, message: message.trim(), ...changed };
}

/** What is in the folder and not in a commit yet, with the names of new files. Null if git cannot tell. */
export async function notCommitted(
  root: string,
  only?: string,
): Promise<(Changed & { added: string[] }) | null> {
  const head = await git(root, "rev-parse", "HEAD").catch(() => "");
  const changed = await difference(root, [head.trim()], { ...TO_READ, only });
  if (!changed) return null;
  const others = await git(root, "ls-files", "-o", "--exclude-standard", "-z").catch(() => "");
  const added = others.split("\0").filter((file) => file && (!only || isIn(only, file)));
  return { ...changed, added };
}
