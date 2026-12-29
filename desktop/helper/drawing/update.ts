import { rename, rm } from "node:fs/promises";
import type { Board } from "../../shared/board";
import { isFolder, parentOf, repoOf, rootId } from "../../shared/board-id";
import { boardsInside, deleteBoards, loadBoard, saveBoard } from "../storage/boards";
import {
  changedSince,
  compare,
  latestCommit,
  matters,
  recentCommits,
  type Changed,
} from "../storage/commits";
import { quotedFiles } from "../../shared/quoted-files";
import { codeRoot, commitOf } from "../storage/folders";
import { isHalfway } from "../storage/local-git";
import { repoDir, updateRepoDir } from "../storage/paths";
import { loadSettings } from "../storage/settings";
import { startGit } from "../storage/start-git";
import { keepVersion, versionAt } from "../storage/versions";
import { clone } from "../storage/repository";
import { carryOnAhead } from "./ahead";
import { draw } from "./draw";
import { cancelJob, drawnAhead, isBusy, startUpdate, type Report } from "./jobs";
import { changesOn } from "./quoted";
import { verify } from "./verify";

const TRY_AGAIN_AFTER_MS = 30 * 60_000;
/** When an update last failed, by board and commit. Trying again right away would most likely fail again. */
const failures = new Map<string, number>();
const failed = (id: string, sha: string) =>
  Date.now() - (failures.get(`${id} ${sha}`) ?? -Infinity) < TRY_AGAIN_AFTER_MS;
const markFailed = (id: string, sha: string) => failures.set(`${id} ${sha}`, Date.now());

/** Forgets failures, because a person asked. */
export const tryAgain = (root: string) => {
  for (const key of [...failures.keys()])
    if (rootId(key) === root || key.startsWith(`${root} `)) failures.delete(key);
};

/** The commit a project should show: what is in the person's folder, or the newest on GitHub. Null if unknown. */
export async function newestCommit(root: string): Promise<string | null> {
  if (!isFolder(root)) return latestCommit(repoOf(root));
  const dir = await codeRoot(root).catch(() => null);
  return dir && !(await isHalfway(dir)) ? (await commitOf(dir)) || null : null;
}

/**
 * Starts bringing a project up to date with `newest`. Of the boards inside it, only those a person is about to see are
 * drawn again. The others follow once someone goes there.
 */
export async function followCode(onScreen: string, newest: string) {
  const root = rootId(onScreen);
  const board = await loadBoard(root);
  if (!board) return;
  const behind = newest !== board.sha && !failed(root, newest);
  const old = await outdated(onScreen, board.sha);
  // Insides that nobody asked for are being drawn from old code, so they give way.
  if (behind) for (const id of drawnAhead()) if (rootId(id) === root) cancelJob(id);
  if (isBusy(root)) return;
  if (behind || old.length) void bringUpToDate(onScreen, behind ? newest : null);
}

async function bringUpToDate(onScreen: string, newest: string | null) {
  const root = rootId(onScreen);
  if (newest) {
    const work = isFolder(root) ? updateFolder : updateRepository;
    const worked = await startUpdate(root, (signal, report) => work(root, signal, report));
    if (!worked) markFailed(root, newest);
  }
  const sha = (await loadBoard(root))?.sha;
  if (!sha) return;
  for (const inside of await outdated(onScreen, sha)) {
    // A person's own drawings come first. The next look carries on here.
    if (isBusy(root)) return;
    if (!(await startUpdate(inside))) markFailed(inside, sha);
  }
  carryOnAhead(root);
}

/** The boards drawn from older code that are on screen, around that, or one step further in. Outer ones come first. */
async function outdated(onScreen: string, sha: string) {
  const { drawAhead } = await loadSettings();
  const near = (id: string) =>
    `${onScreen}~`.startsWith(`${id}~`) || (drawAhead && parentOf(id)?.board === onScreen);
  return (await boardsInside(rootId(onScreen)))
    .filter(({ id, board }) => near(id) && board.sha !== sha && !failed(id, sha))
    .map(({ id }) => id);
}

/** Starts git in the person's folder. Boards that still fit the code belong to its first commit, so Claude need not look. */
export async function startHistory(root: string) {
  for (const id of drawnAhead()) if (rootId(id) === root) cancelJob(id);
  if (isBusy(root)) throw new Error("Claude is still drawing this project. Try again once that is done.");
  const dir = await codeRoot(root);
  await startGit(dir);
  const sha = await commitOf(dir);
  const outer = await loadBoard(root);
  for (const { id, board } of [
    ...(outer ? [{ id: root, board: outer }] : []),
    ...(await boardsInside(root)),
  ]) {
    const fits = await stillFits(dir, board);
    if (fits) await saveBoard(id, { ...fits, sha });
  }
}

/** Works from a new copy of the code, like a redraw, but looks only at what changed. */
async function updateRepository(id: string, signal: AbortSignal, report: Report) {
  const repo = repoOf(id);
  const root = updateRepoDir(id);
  try {
    report("downloading", 0);
    const previous = await loadBoard(id);
    if (!previous) throw new Error("There is no board to update.");
    const sha = await clone(repo, root);
    signal.throwIfAborted();
    // People can read what was merged while the drawing catches up.
    const commits = await recentCommits(root);
    await saveBoard(id, { ...previous, changes: changesOn(previous, commits) });
    const changed = await compare(repoDir(id), root);
    const board =
      (changed && (await asItWas(root, previous, changed))) ??
      (await draw({ root, repo, sha, previous, changed: changed ?? undefined, signal, report }));
    signal.throwIfAborted();
    await saveBoard(id, { ...board, sha, changes: changesOn(board, commits) });
    await sortOutInsides(id, sha, changed);
    await rm(repoDir(id), { recursive: true, force: true });
    await rename(root, repoDir(id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

/** After a checkout, a commit or a pull in the person's own folder. Coming back to a commit brings its boards back. */
async function updateFolder(id: string, signal: AbortSignal, report: Report) {
  const root = await codeRoot(id);
  const previous = await loadBoard(id);
  if (!previous) throw new Error("There is no board to update.");
  const sha = await commitOf(root);
  await keepVersion(id);
  const [changed, [known, ...insides]] = await Promise.all([
    changedSince(root, previous.sha),
    versionAt(id, sha),
  ]);
  const board =
    (known && (await stillFits(root, known.board))) ??
    (changed && (await asItWas(root, previous, changed))) ??
    (await draw({ root, repo: repoOf(id), sha, previous, changed: changed ?? undefined, signal, report }));
  signal.throwIfAborted();
  await saveBoard(id, { ...board, sha });
  await sortOutInsides(id, sha, changed);
  for (const inside of insides) {
    const parent = parentOf(inside.id)!;
    const outer = await loadBoard(parent.board);
    const fits = outer?.parts.some((p) => p.id === parent.part) && (await stillFits(root, inside.board));
    if (fits) await saveBoard(inside.id, fits);
  }
}

/** A board with its quotes looked up again, or null if the code no longer has them all. */
async function stillFits(root: string, old: Board): Promise<Board | null> {
  const { board, problems } = await verify(root, old);
  return problems.length ? null : { ...old, ...board };
}

/** The same board, if nothing that changed can matter to it. Then Claude need not look. */
export async function asItWas(root: string, previous: Board, { files }: Changed): Promise<Board | null> {
  return files.some(matters) ? null : stillFits(root, previous);
}

/** Insides that quote nothing that changed are still right. The others keep their old commit, and so are drawn again. */
export async function sortOutInsides(root: string, sha: string, changed: Changed | null) {
  const files = new Set(changed?.files);
  for (const { id, board } of await boardsInside(root)) {
    const parent = parentOf(id)!;
    const outer = await loadBoard(parent.board);
    if (!outer?.parts.some((p) => p.id === parent.part)) await deleteBoards(id);
    else if (changed && ![...quotedFiles(board)].some((f) => files.has(f)))
      await saveBoard(id, { ...board, sha });
  }
}
