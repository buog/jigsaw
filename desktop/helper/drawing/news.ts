import { isFolder, isShared, repoOf, rootId } from "../../shared/board-id";
import type { Change, News } from "../../shared/changes";
import { changePage, githubPage } from "../../shared/github";
import { loadBoard } from "../storage/boards";
import { filesIn } from "../storage/commits";
import { inTurn } from "../storage/copies";
import { codeRoot } from "../storage/folders";
import { openPage } from "../storage/editor";
import { switchBranch } from "../storage/branches";
import { branchOf, canPull, pull, remoteOf } from "../storage/local-git";
import { changesOf, isSorting, startSorting } from "./changes";
import { forgetJobs, isBeingRead, isUpdating } from "./jobs";
import { changesOn } from "./quoted";
import { followCode, newestCommit, tryAgain } from "./update";

/** Where the code of a project stands. If `follow` is true, its board is brought up to date with it. */
export async function newsOf(onScreen: string, follow: boolean): Promise<News | "no git" | null> {
  const root = rootId(onScreen);
  if (isShared(root)) return null;
  const newest = await newestCommit(root);
  if (follow && newest) await followCode(onScreen, newest);
  const [board, dir] = await Promise.all([loadBoard(root), codeRoot(root).catch(() => null)]);
  if (!board || !dir) return null;
  const branch = await branchOf(dir);
  if (!branch) return isFolder(root) ? "no git" : null;
  const { sha } = board;
  // The person's own folder may have moved on since the board was drawn.
  const changes = await changesOf(root, board, dir);
  if (follow) startSorting(root, board, dir, changes);
  const site = (await siteOf(root)) ?? undefined;
  const inside = onScreen === root ? undefined : await changesInside(onScreen, dir, changes);
  // Other boards of the project may still be catching up, but nobody is looking at those.
  const shown = onScreen === root ? board : await loadBoard(onScreen);
  const updating = isUpdating(root) && shown?.sha !== newest;
  const about = { branch, site, sha, changes, inside, updating, sorting: isSorting(root) };
  if (newest && newest !== sha) return { ...about, status: "behind" };
  // Without a newest commit, git may be halfway through a merge. Then nothing can be said yet.
  const pullable = !newest ? null : isFolder(root) ? await canPull(dir) : false;
  return { ...about, status: pullable === null ? "unknown" : pullable ? "pull" : "latest" };
}

/** The page of a project on GitHub. */
const siteOf = async (root: string) =>
  githubPage(isFolder(root) ? await remoteOf(await codeRoot(root)) : `https://github.com/${repoOf(root)}`);

export async function openChange(board: string, change: { sha: string; pr?: number; since?: string }) {
  const site = await siteOf(rootId(board));
  if (!site) throw new Error("This project is not on GitHub.");
  await openPage(changePage(site, change));
}

/** The files of a commit never change, so git is asked once. */
const known = new Map<string, string[]>();

/** The changes that touched the inside of a part. */
async function changesInside(id: string, dir: string, changes: Change[]): Promise<Change[]> {
  const board = await loadBoard(id);
  if (!board || board.map) return [];
  const commits = await Promise.all(
    changes.map(async (change) => {
      const { sha, before = "" } = change;
      const key = `${dir} ${sha}`;
      const files = known.get(key) ?? (await filesIn(dir, before, sha));
      // Without any, its code may not be here yet.
      if (files.length) known.set(key, files);
      return { ...change, before, files };
    }),
  );
  return changesOn(board, commits).filter((change) => change.parts.length);
}

/** Because a person asked: gets the newest code if theirs is older, and brings the board up to date with it. */
export async function catchUp(onScreen: string) {
  const root = rootId(onScreen);
  const board = await loadBoard(root);
  if (isFolder(root) && (await newestCommit(root)) === board?.sha) await pull(await codeRoot(root));
  tryAgain(root);
  const newest = await newestCommit(root);
  if (newest) await followCode(onScreen, newest);
}

/** Puts the person's folder on another branch. What was being updated for the old one would mix up the two. */
export async function goToBranch(id: string, branch: string) {
  const root = rootId(id);
  if (isBeingRead(root)) throw new Error("Claude is still drawing this project. Switch once that is done.");
  const dir = await codeRoot(root);
  forgetJobs(root);
  // Not while a change is put in the folder, undone or committed.
  await inTurn(dir, () => switchBranch(dir, branch));
  tryAgain(root);
}
