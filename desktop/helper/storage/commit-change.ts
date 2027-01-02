import { existsSync } from "node:fs";
import { lstat, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { CommitPlan } from "../../shared/chat";
import { BYTES, changesIn, merged } from "./copies";
import { runGit } from "./git";
import { branchOf, isHalfway } from "./local-git";
import { mayHoldSecrets } from "./private-files";
import { ON_WINDOWS } from "./windows";

/**
 * Commits one change from a chat and nothing else, or the files the person picks, whoever changed them. What else is not
 * committed or is staged stays as it is, for a change also in the same files. The project's own hooks are never run,
 * because they are code of the project.
 */

const TIME_LIMIT_MS = 30_000;
/** Long enough to unlock a key. */
const SIGN_TIME_LIMIT_MS = 120_000;
const MAX_OUTPUT = 64_000_000;
const NEW_FILE = "100644";
/** Their names are handed to git, which takes only so many. */
const MOST_FILES = 2_000;
/** Windows takes this many characters with a command, of which each file needs some beside its name. */
const MOST_CHARS = 30_000;
const CHARS_BESIDE = 70;

type Extra = { env?: Record<string, string>; timeout?: number; encoding?: BufferEncoding };
/** Nobody is there to type a password. */
const git = (root: string, args: string[], { env, timeout = TIME_LIMIT_MS, encoding }: Extra = {}) =>
  runGit(
    [
      ...["-C", root, "--literal-pathspecs", "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null"],
      ...["-c", "core.safecrlf=false", ...args],
    ],
    {
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", SSH_ASKPASS_REQUIRE: "never", ...env },
      timeout,
      maxBuffer: MAX_OUTPUT,
      encoding,
    },
  ).then(({ stdout }) => String(stdout));
const ask = (root: string, ...args: string[]) =>
  git(root, args).then(
    (out) => out.trim(),
    () => "",
  );

type Entry = { mode: string; id: string };
/** A file in the commit and among what is staged. Null where it is gone. */
type Write = { file: string; staged: Entry | null; now: Entry | null; stage: Entry | null; mixed: boolean };

/** What would be committed, worked out without changing anything. */
export async function planCommit(root: string, copy: string): Promise<Omit<CommitPlan, "message">> {
  const [branch, writes] = await Promise.all([checked(root), writesOf(root, copy)]);
  return planOf(root, branch, writes);
}

/** What could be committed of everything in the folder, whoever changed it. */
export async function planFolder(root: string): Promise<Omit<CommitPlan, "message">> {
  const [branch, writes] = await Promise.all([
    checked(root),
    looseFiles(root).then((all) => wholeOf(root, all)),
  ]);
  const plan = await planOf(root, branch, writes);
  return { ...plan, secret: plan.files.filter(mayHoldSecrets) };
}

async function planOf(root: string, branch: string, writes: Write[]) {
  const to = await targetOf(root, branch);
  return {
    branch,
    files: writes.map(({ file }) => file),
    mixed: writes.filter(({ mixed }) => mixed).map(({ file }) => file),
    to: to?.name,
    earlier: to
      ? Number(await ask(root, "rev-list", "--count", "HEAD", "--not", `--remotes=${to.remote}`))
      : 0,
    skipsChecks: await hasHook(root),
  };
}

/**
 * Commits the change, and gives the short name of the commit. Null if all of it was committed already. The files in
 * `whole` may be committed with the other work in them.
 */
export async function commitChange(
  root: string,
  copy: string,
  message: string,
  whole: string[] = [],
): Promise<string | null> {
  if (!message.trim()) throw new Error("Say what changed first.");
  await checked(root);
  const writes = await writesOf(root, copy);
  if (!writes.length) return null;
  const unsaid = writes.filter(({ file, mixed }) => mixed && !whole.includes(file));
  if (unsaid.length)
    throw new Error(
      `There is other work in ${unsaid.map(({ file }) => file).join(", ")} too. Look again first.`,
    );
  return commitWrites(root, message, writes);
}

/** Commits these files as they are in the folder, and gives the short name of the commit. */
export async function commitFiles(root: string, files: string[], message: string): Promise<string> {
  if (!message.trim()) throw new Error("Say what changed first.");
  if (!files.length) throw new Error("Pick at least one file.");
  await checked(root);
  const loose = new Set(await looseFiles(root));
  const gone = files.filter((file) => !loose.has(file));
  if (gone.length) throw new Error(`${gone.join(", ")} changed meanwhile. Look again first.`);
  return commitWrites(root, message, await wholeOf(root, files));
}

async function commitWrites(root: string, message: string, writes: Write[]) {
  const inside = await ask(root, "rev-parse", "--show-prefix");
  const old = await ask(root, "rev-parse", "-q", "--verify", "HEAD^{commit}");
  const dir = await mkdtemp(path.join(tmpdir(), "jigsaw-commit-"));
  try {
    // A list of its own, so that what the person staged is not in the commit.
    const env = { GIT_INDEX_FILE: path.join(dir, "index") };
    await git(root, old ? ["read-tree", old] : ["read-tree", "--empty"], { env });
    await git(
      root,
      listing(
        inside,
        writes.map(({ file, now }) => [file, now]),
      ),
      { env },
    );
    const tree = (await git(root, ["write-tree"], { env })).trim();
    const signs = (await ask(root, "config", "--type=bool", "commit.gpgsign")) === "true";
    const commit = await git(
      root,
      ["commit-tree", ...(signs ? ["-S"] : []), ...(old ? ["-p", old] : []), "-m", message.trim(), tree],
      { timeout: SIGN_TIME_LIMIT_MS },
    ).then((out) => out.trim(), explain);
    // First, or git would for a moment believe that the person wants to take the change out again.
    await git(
      root,
      listing(
        inside,
        writes.map(({ file, stage }) => [file, stage]),
      ),
    );
    const title = message.trim().split("\n")[0];
    try {
      // Only if nobody else committed meanwhile.
      await git(root, [
        "update-ref",
        "-m",
        `commit: ${title}`,
        "HEAD",
        commit,
        old || "0".repeat(commit.length),
      ]);
    } catch (cause) {
      await git(
        root,
        listing(
          inside,
          writes.map(({ file, staged }) => [file, staged]),
        ),
      ).catch(() => {});
      throw new Error("Your branch changed just now. Try again.", { cause });
    }
    return await ask(root, "rev-parse", "--short", commit);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Sends the branch to where it is pushed to, never over newer commits there. */
export async function push(root: string, commit?: string) {
  const branch = await checked(root);
  if (commit && !(await has(root, commit)))
    throw new Error(`This was committed on another branch. You are on ${branch} now.`);
  const to = await targetOf(root, branch);
  if (!to) throw new Error("This project has no place to push to yet.");
  const first = to.first ? ["-u"] : [];
  try {
    await git(root, ["push", "-q", "--no-verify", ...first, "--", to.remote, `HEAD:${to.ref}`], {
      timeout: SIGN_TIME_LIMIT_MS,
    });
  } catch (cause) {
    const text = String((cause as { stderr?: string }).stderr || cause);
    if (/fetch first|non-fast-forward|behind/i.test(text))
      throw new Error(`${to.name} has newer commits. Pull them first, then push again.`, { cause });
    if (/protected|GH006|GH013|pre-receive/i.test(text))
      throw new Error(`${to.name} does not take pushes directly. Push from a branch of your own.`, { cause });
    if (/authenticat|permission|denied|could not read|terminal prompts/i.test(text))
      throw new Error("Git could not sign in there. Push once in your terminal, then it works here too.", {
        cause,
      });
    throw new Error("Could not push. Try it in your terminal to see why.", { cause });
  }
}

const has = (root: string, commit: string) =>
  git(root, ["merge-base", "--is-ancestor", commit, "HEAD"]).then(
    () => true,
    () => false,
  );

/** The branch to commit on, if now is a good time. */
async function checked(root: string) {
  if (await isHalfway(root))
    throw new Error("Git is in the middle of a merge or rebase. Finish that first, then commit.");
  if (!(await ask(root, "symbolic-ref", "-q", "HEAD")))
    throw new Error("You are not on a branch. Switch to one first, then commit.");
  return branchOf(root);
}

/** Where a branch is pushed to. Null if the project is nowhere else yet. */
async function targetOf(root: string, branch: string) {
  const [own, usual, from, ref, remotes] = await Promise.all([
    ask(root, "config", `branch.${branch}.pushRemote`),
    ask(root, "config", "remote.pushDefault"),
    ask(root, "config", `branch.${branch}.remote`),
    ask(root, "config", `branch.${branch}.merge`),
    ask(root, "remote"),
  ]);
  const known = remotes.split("\n").filter(Boolean);
  const remote = own || usual || from || (known.includes("origin") ? "origin" : known[0]);
  if (!remote || !known.includes(remote)) return null;
  const there = remote === from && ref ? ref : `refs/heads/${branch}`;
  return { remote, ref: there, name: `${remote}/${there.replace("refs/heads/", "")}`, first: !from };
}

/** Whether the project has programs that git would run. Asked without our own settings, which turn them off. */
async function hasHook(root: string) {
  const { stdout } = await runGit(["-C", root, "rev-parse", "--git-path", "hooks"]);
  const dir = path.resolve(root, String(stdout).trim());
  return ["pre-commit", "commit-msg", "pre-push"].some((name) => existsSync(path.join(dir, name)));
}

/** Tells git about many files in one go. It takes some of the names from the top of the repository, not from here. */
const listing = (inside: string, files: [string, Entry | null][]) => [
  ...["update-index", "--add", "--replace"],
  ...files.flatMap(([file, entry]) =>
    entry ? ["--cacheinfo", `${entry.mode},${entry.id},${inside}${file}`] : [],
  ),
  ...(files.some(([, entry]) => !entry) ? ["--force-remove", "--"] : []),
  ...files.flatMap(([file, entry]) => (entry ? [] : [file])),
];

/** How each changed file will be in the commit and among what is staged, leaving out what is committed already. */
async function writesOf(root: string, copy: string): Promise<Write[]> {
  const changes = await changesIn(copy);
  if (!changes.length) return [];
  const names = changes.map(({ file }) => file);
  const [head, staged] = await recorded(root, names);
  const dir = await mkdtemp(path.join(tmpdir(), "jigsaw-files-"));
  let count = 0;
  /** Stores a text the way git would, such as with other line ends. */
  async function store(text: string | null, file: string, asIs = false) {
    if (text === null) return null;
    const from = path.join(dir, String(count++));
    await writeFile(from, text, BYTES);
    const how = asIs ? "--no-filters" : `--path=${file}`;
    return (await git(root, ["hash-object", "-w", how, "--", from])).trim();
  }
  const read = (id: string | null) =>
    id === null ? null : git(root, ["cat-file", "blob", id], { encoding: BYTES });

  try {
    const writes: Write[] = [];
    for (const { file, before, after } of changes) {
      const was = head.get(file) ?? null;
      const index = staged.get(file) ?? null;
      const [from, to] = [await store(before, file), await store(after, file)];
      /** The change on top of another version of the file. Undefined if it does not fit. */
      const onTop = async (id: string | null) => {
        if (id === from || id === to) return to;
        const text = await merged(await read(id), await read(from), await read(to));
        return text === undefined ? undefined : store(text, file, true);
      };
      let now = await onTop(was?.id ?? null);
      let stage = index?.id === was?.id ? now : await onTop(index?.id ?? null);
      const mixed = now === undefined || stage === undefined;
      if (now === undefined || stage === undefined)
        now = stage = await store(await readFile(path.join(root, file), BYTES).catch(() => null), file);
      if (now !== (was?.id ?? null))
        writes.push({
          ...{ file, staged: index, mixed },
          now: now === null ? null : { mode: was?.mode ?? NEW_FILE, id: now },
          stage: stage === null ? null : { mode: index?.mode ?? was?.mode ?? NEW_FILE, id: stage },
        });
    }
    return writes;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** How files are in the last commit and among what is staged. */
async function recorded(root: string, names: string[]) {
  const [head, staged, filters] = await Promise.all([
    git(root, ["ls-tree", "-z", "HEAD", "--", ...names]).then(entriesOf, () => new Map<string, Entry>()),
    git(root, ["ls-files", "-s", "-z", "--", ...names]).then(entriesOf),
    git(root, ["check-attr", "-z", "filter", "--", ...names]),
  ]);
  const special = filters
    .split("\0")
    .findIndex((word, i) => i % 3 === 2 && !/^(unspecified|unset)$/.test(word) && word);
  if (special > 0)
    throw new Error(
      `Git stores ${filters.split("\0")[special - 2]} in a special way. Commit it in your terminal.`,
    );
  return [head, staged];
}

/** Every file that is not in the folder as it was committed last, also new ones. Not what git ignores. */
async function looseFiles(root: string) {
  const names = async (...args: string[]) => (await git(root, args)).split("\0").filter(Boolean);
  const committed = await ask(root, "rev-parse", "-q", "--verify", "HEAD^{commit}");
  const [changed, added] = await Promise.all([
    committed
      ? names("diff", "--no-ext-diff", "--no-renames", "--relative", "--name-only", "-z", committed)
      : names("ls-files", "-z"),
    names("ls-files", "-o", "--exclude-standard", "-z"),
  ]);
  // A repository inside this one ends in a slash. It has commits of its own.
  return [...new Set([...changed, ...added])].filter((file) => !file.endsWith("/")).sort();
}

/** Files as they are in the folder now, with everything in them. */
async function wholeOf(root: string, files: string[]): Promise<Write[]> {
  if (!files.length) return [];
  const chars = files.reduce((sum, file) => sum + file.length + CHARS_BESIDE, 0);
  if (files.length > MOST_FILES || (ON_WINDOWS && chars > MOST_CHARS))
    throw new Error(
      `${files.length} files are not committed, too many for here. Commit them in your terminal.`,
    );
  const clashing = await ask(root, "diff", "--name-only", "--diff-filter=U", "--relative");
  if (clashing) throw new Error(`Solve the conflicts in ${clashing.split("\n").join(", ")} first.`);
  const [head, staged] = await recorded(root, files);
  const dir = await mkdtemp(path.join(tmpdir(), "jigsaw-files-"));
  try {
    // Git itself reads them, into a list of its own, so links and files that can be run stay what they are.
    const env = { GIT_INDEX_FILE: path.join(dir, "index") };
    await git(root, head.size ? ["read-tree", "HEAD"] : ["read-tree", "--empty"], { env });
    const there = await Promise.all(
      files.map(async (file) => head.has(file) || !!(await lstat(path.join(root, file)).catch(() => null))),
    );
    const list = path.join(dir, "names");
    await writeFile(list, files.filter((_, i) => there[i]).join("\0"));
    await git(root, ["add", "-A", "-f", `--pathspec-from-file=${list}`, "--pathspec-file-nul"], { env });
    const now = entriesOf(await git(root, ["ls-files", "-s", "-z", "--", ...files], { env }));
    return files.flatMap((file) => {
      const [was, is] = [head.get(file) ?? null, now.get(file) ?? null];
      if (was?.id === is?.id && was?.mode === is?.mode) return [];
      return [{ file, staged: staged.get(file) ?? null, now: is, stage: is, mixed: false }];
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reads "mode id stage\tfile" and "mode type id\tfile". */
const entriesOf = (out: string) =>
  new Map(
    out
      .split("\0")
      .filter(Boolean)
      .map((line): [string, Entry] => {
        const [about, file] = [line.slice(0, line.indexOf("\t")), line.slice(line.indexOf("\t") + 1)];
        const [mode, second, third] = about.split(" ");
        return [file, { mode, id: second.length >= 40 ? second : third }];
      }),
  );

function explain(cause: unknown): never {
  const text = String((cause as { stderr?: string }).stderr || cause);
  if (/tell me who you are|empty ident|auto-detect/i.test(text))
    throw new Error("Git does not know your name yet. Set user.name and user.email in git, then try again.", {
      cause,
    });
  if (/gpg|sign/i.test(text))
    throw new Error("Git could not sign the commit. Commit it in your terminal to see why.", { cause });
  throw new Error("Could not commit. Try it in your terminal to see why.", { cause });
}
