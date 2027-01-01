import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Board } from "../../shared/board";
import { isBoard } from "../../shared/saved-board";
import { boardsInside, loadBoard } from "./boards";
import { isCommit } from "./commits";
import { explainedDir, versionsDir } from "./paths";

const MAX_KEPT = 8;

/** Keeps a project's boards as they are at a commit, so that coming back to a branch need not draw them again. */
export async function keepVersion(root: string) {
  const board = await loadBoard(root);
  if (!board || !isCommit(board.sha)) return;
  const dir = path.join(versionsDir(root), board.sha);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const insides = (await boardsInside(root)).filter((inside) => inside.board.sha === board.sha);
  for (const { id, board: kept } of [{ id: root, board }, ...insides])
    await writeFile(path.join(dir, `${id}.json`), JSON.stringify(kept));
  await forgetOldest(root);
}

/** A project's boards from when it was last at this commit, the project itself first. */
export async function versionAt(root: string, sha: string): Promise<{ id: string; board: Board }[]> {
  if (!isCommit(sha)) return [];
  const dir = path.join(versionsDir(root), sha);
  const names = (await readdir(dir).catch(() => [] as string[])).filter((name) => name.endsWith(".json"));
  const ids = names.map((name) => name.slice(0, -".json".length)).sort((a, b) => a.length - b.length);
  return Promise.all(
    ids.map(async (id) => {
      const board: unknown = JSON.parse(await readFile(path.join(dir, `${id}.json`), "utf8"));
      if (!isBoard(board)) throw new Error("This version is damaged.");
      return { id, board };
    }),
  ).catch(() => []);
}

async function forgetOldest(root: string) {
  const dirs = (await readdir(versionsDir(root))).map((name) => path.join(versionsDir(root), name));
  const aged = await Promise.all(dirs.map(async (dir) => ({ dir, at: (await stat(dir)).mtimeMs })));
  const old = aged.sort((a, b) => b.at - a.at).slice(MAX_KEPT);
  await Promise.all(old.map(({ dir }) => rm(dir, { recursive: true, force: true })));
}

export const forgetVersions = (root: string) => rm(versionsDir(root), { recursive: true, force: true });
export const forgetExplained = (root: string) => rm(explainedDir(root), { recursive: true, force: true });
