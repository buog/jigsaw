import { rename, rm } from "node:fs/promises";
import type { Board } from "../../shared/board";
import { isFolder, parentOf, repoOf, rootId } from "../../shared/board-id";
import { boardsInside, deleteBoards, loadBoard, saveBoard } from "../storage/boards";
import { compare, latestCommit, matters, recentCommits, type Changed } from "../storage/commits";
import { repoDir, updateRepoDir } from "../storage/paths";
import { loadSettings } from "../storage/settings";
import { clone } from "../storage/repository";
import { carryOnAhead } from "./ahead";
import { draw } from "./draw";
import { isBusy, startUpdate, type Report } from "./jobs";
import { changesOn, quotedFiles } from "./quoted";
import { verify } from "./verify";

const TRY_AGAIN_AFTER_MS = 30 * 60_000;
/** When an update last failed, by board and commit. Trying again right away would most likely fail again. */
const failures = new Map<string, number>();
const failed = (id: string, sha: string) =>
  Date.now() - (failures.get(`${id} ${sha}`) ?? -Infinity) < TRY_AGAIN_AFTER_MS;
const markFailed = (id: string, sha: string) => failures.set(`${id} ${sha}`, Date.now());

/**
 * Looks for newer code on GitHub, and starts bringing the project up to date. Of the boards inside it, only those a
 * person is about to see are drawn again. The others follow once someone goes there.
 */
export async function followGitHub(onScreen: string) {
  const root = rootId(onScreen);
  if (isBusy(root)) return;
  // A person's own folder changes all the time while they work in it.
  const board = isFolder(root) ? null : await loadBoard(root);
  const latest = board && (await latestCommit(repoOf(root)));
  // Something may have started in the meantime.
  if (!board || !latest || isBusy(root)) return;
  const behind = latest !== board.sha && !failed(root, latest);
  if (behind || (await outdated(onScreen, board.sha)).length)
    void bringUpToDate(onScreen, behind ? latest : null);
}

async function bringUpToDate(onScreen: string, latest: string | null) {
  const root = rootId(onScreen);
  if (latest) {
    const worked = await startUpdate(root, (signal, report) => updateRepository(root, signal, report));
    if (!worked) markFailed(root, latest);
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

/** The same board, if nothing that changed can matter to it. Then Claude need not look. */
export async function asItWas(root: string, previous: Board, { files }: Changed): Promise<Board | null> {
  if (files.some(matters)) return null;
  const { board, problems } = await verify(root, previous);
  return problems.length ? null : { ...previous, ...board };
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
