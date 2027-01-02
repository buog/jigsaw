import { constants } from "node:fs";
import { copyFile, lstat, mkdir, mkdtemp, readFile, realpath, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { runGit } from "./git";
import { copyDir, copiesDir } from "./paths";
import { isPrivate, mayHoldSecrets } from "./private-files";
import { resolveForWriting } from "./repository";

/**
 * Claude changes a copy of the code. Only a finished change is put into the person's folder, all of it or nothing, and
 * what they did there in the meantime is never lost.
 */

const TIME_LIMIT_MS = 120_000;
const MAX_OUTPUT = 64_000_000;
const COPIED_AT_ONCE = 64;

/** A git of the copy's own, which nothing the person has set can change. */
const PLAIN = [
  ...["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false"],
  ...["-c", "core.quotepath=false", "-c", "core.autocrlf=false", "-c", "core.excludesFile=/dev/null"],
  ...["-c", "user.name=Jigsaw", "-c", "user.email=jigsaw@localhost"],
];
const git = (dir: string, ...args: string[]) => gitAs("utf8", dir, args);
const gitAs = (encoding: BufferEncoding, dir: string, args: string[]) =>
  runGit(["-C", dir, ...PLAIN, ...args], { timeout: TIME_LIMIT_MS, maxBuffer: MAX_OUTPUT, encoding }).then(
    ({ stdout }) => String(stdout),
  );
/** Keeps every byte of a file as it is, also of a picture. */
export const BYTES = "latin1";
/** Names the first commit in a copy: the code as it was in the person's folder. */
const START = "start";

/** Copies a folder as it is now, with unfinished work, but without secrets and what git ignores. Replaces an old copy. */
export async function makeCopy(root: string, project: string, chat: string) {
  const files = await runGit(["-C", root, "ls-files", "-coz", "--exclude-standard"], {
    timeout: TIME_LIMIT_MS,
    maxBuffer: MAX_OUTPUT,
  }).then(
    ({ stdout }) => [...new Set(stdout.split("\0").filter(Boolean))],
    () => {
      throw new Error("Jigsaw needs git to make changes safely. Turn it on under Changes.");
    },
  );
  const dir = copyDir(project, chat);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (let i = 0; i < files.length; i += COPIED_AT_ONCE)
    await Promise.all(files.slice(i, i + COPIED_AT_ONCE).map((file) => copyOne(root, dir, file)));
  await git(dir, "init", "-q");
  // Every byte stays as it is, whatever the project asks git to do with its files.
  await mkdir(path.join(dir, ".git/info"), { recursive: true });
  await writeFile(path.join(dir, ".git/info/attributes"), "* -text -filter -ident\n");
  await git(dir, "add", "-A", "-f");
  await git(dir, "commit", "-q", "--allow-empty", "-m", "Before");
  await git(dir, "tag", START);
  return realpath(dir);
}

/** Links are left out, because they can lead out of the copy. A file that is gone, or a repository inside, too. */
export async function copyOne(root: string, dir: string, file: string) {
  const from = path.join(root, file);
  if (mayHoldSecrets(file) || !(await lstat(from).catch(() => null))?.isFile()) return;
  const to = path.join(dir, file);
  await mkdir(path.dirname(to), { recursive: true });
  // Takes no extra room on a Mac until one of the two changes.
  await copyFile(from, to, constants.COPYFILE_FICLONE);
}

/** Where the copy of a chat is, or null if it has none. */
export async function copyOf(project: string, chat: string) {
  const dir = await realpath(copyDir(project, chat)).catch(() => null);
  if (!dir) return null;
  // Without a git of its own, git would look at the folders around it.
  const own = await git(dir, "rev-parse", "--show-toplevel").catch(() => "");
  return own.trim() && path.resolve(own.trim()) === dir ? dir : null;
}

/** What is being read from each copy. Git lets only one at a time look for changes. */
const reading = new Map<string, Promise<unknown>>();

/** Everything that is different in a copy by now, as git prints it. */
export function patchOf(dir: string): Promise<string> {
  const patch = (reading.get(dir) ?? Promise.resolve()).then(() => readPatch(dir));
  const settled = patch
    .catch(() => {})
    .then(() => void (reading.get(dir) === settled && reading.delete(dir)));
  reading.set(dir, settled);
  return patch;
}

async function readPatch(dir: string) {
  // Left behind when Jigsaw was closed in the middle of it.
  await rm(path.join(dir, ".git/index.lock"), { force: true });
  await git(dir, "add", "-A", "-f");
  if (await git(dir, "status", "--porcelain")) await git(dir, "commit", "-q", "-m", "Changed");
  return git(
    dir,
    ...["diff", "--no-ext-diff", "--no-textconv", "--no-color", "--no-renames"],
    ...["--src-prefix=a/", "--dst-prefix=b/", START, "HEAD"],
  );
}

/** The person changed the same lines since the copy was made. Nothing was written. */
export class Clash extends Error {
  constructor(readonly files: string[]) {
    super(`Your code changed in the same place since: ${files.join(", ")}.`);
  }
}

/** Puts what was changed in a copy into the person's folder. */
export const keepCopy = (root: string, dir: string) => inTurn(root, () => carry(root, dir, START, "HEAD"));
/** Takes it out again. */
export const takeBack = (root: string, dir: string) => inTurn(root, () => carry(root, dir, "HEAD", START));

/** What is going on in each folder. Two changes can be done at the same moment. */
const busy = new Map<string, Promise<unknown>>();
export function inTurn<T>(root: string, work: () => Promise<T>): Promise<T> {
  const mine = (busy.get(root) ?? Promise.resolve()).then(work);
  busy.set(
    root,
    mine.catch(() => {}),
  );
  return mine;
}

/** Every file that is different in a copy, before and after. Null where there is none. */
export async function changesIn(dir: string) {
  return Promise.all(
    (await namesBetween(dir, START, "HEAD")).map(async (file) => {
      const [before, after] = await Promise.all([textAt(dir, START, file), textAt(dir, "HEAD", file)]);
      return { file, before, after };
    }),
  );
}
const namesBetween = async (dir: string, from: string, to: string) =>
  (await git(dir, "diff", "--name-only", "--no-renames", "-z", from, to)).split("\0").filter(Boolean);

type Write = { file: string; full: string; was: string | null; text: string | null };

/** Everything is worked out before the first file is written, and put back if one cannot be. */
async function carry(root: string, dir: string, from: string, to: string) {
  const writes: Write[] = [];
  const clashes: string[] = [];
  for (const file of await namesBetween(dir, from, to)) {
    const full = await resolveForWriting(root, file);
    if (!full || (await isPrivate(root, file))) throw new Error(`${file} cannot be changed from here.`);
    const [before, after, was] = await Promise.all([
      textAt(dir, from, file),
      textAt(dir, to, file),
      readFile(full, BYTES).catch(() => null),
    ]);
    if (was === after) continue;
    const text = was === before ? after : await merged(was, before, after);
    if (text === undefined) clashes.push(file);
    else writes.push({ file, full, was, text });
  }
  if (clashes.length) throw new Clash(clashes);
  const done: Write[] = [];
  try {
    for (const write of writes) {
      done.push(write);
      await put(write.full, write.text);
    }
  } catch (cause) {
    for (const { full, was } of done) await put(full, was).catch(() => {});
    throw new Error("Could not write to your folder. Your files are as they were.", { cause });
  }
}

async function put(full: string, text: string | null) {
  if (text === null) return unlink(full);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, text, BYTES);
}

/** A file as it was at a commit of the copy, or null if there was none. */
async function textAt(dir: string, commit: string, file: string) {
  if (!(await git(dir, "ls-tree", "--name-only", commit, "--", `:(literal)${file}`))) return null;
  return gitAs(BYTES, dir, ["cat-file", "blob", `${commit}:${file}`]);
}

/** Both sets of changes in one text, or undefined if they are about the same lines. */
export async function merged(mine: string | null, before: string | null, theirs: string | null) {
  if (mine === null || before === null || theirs === null) return undefined;
  const dir = await mkdtemp(path.join(tmpdir(), "jigsaw-merge-"));
  try {
    const files = ["mine", "before", "theirs"].map((name) => path.join(dir, name));
    await Promise.all([mine, before, theirs].map((text, i) => writeFile(files[i], text, BYTES)));
    // Fails with the number of clashes.
    const { stdout } = await runGit(["merge-file", "-p", "-q", ...files], {
      maxBuffer: MAX_OUTPUT,
      encoding: BYTES,
    });
    return String(stdout);
  } catch {
    return undefined;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export const deleteCopies = (project: string) => rm(copiesDir(project), { recursive: true, force: true });
