import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import type { Board } from "../../shared/board";
import { isBoardId, isInside, parentOf } from "../../shared/board-id";
import type { BoardSummary, OuterBoard } from "../../shared/protocol";
import { folderOf } from "./folders";
import { BOARDS_DIR, boardFile } from "./paths";

export async function loadBoard(id: string): Promise<Board | null> {
  if (!isBoardId(id)) return null;
  try {
    return JSON.parse(await readFile(boardFile(id), "utf8")) as Board;
  } catch {
    return null;
  }
}

/** Written to one side first, so a crash never leaves half a board. */
export async function saveBoard(id: string, board: Board) {
  await mkdir(BOARDS_DIR, { recursive: true });
  const draft = `${boardFile(id)}.tmp`;
  await writeFile(draft, JSON.stringify(board, null, 1));
  await rename(draft, boardFile(id));
}

export async function listRepositories(): Promise<BoardSummary[]> {
  const ids = (await savedIds()).filter((id) => !isInside(id));
  const all = await Promise.all(
    ids.map(async (id) => {
      const board = await loadBoard(id);
      if (!board) return null;
      const { repo, name, summary, madeAt } = board;
      return { id, repo, name, summary, madeAt, folder: await folderOf(id) };
    }),
  );
  return all.filter((b) => b !== null).sort((a, b) => b.madeAt.localeCompare(a.madeAt));
}

/** The boards this one is inside of, nearest first. */
export async function outerBoards(id: string): Promise<OuterBoard[]> {
  const parent = parentOf(id);
  const board = parent && (await loadBoard(parent.board));
  if (!board?.parts.some((p) => p.id === parent?.part)) return [];
  return [{ board, part: parent!.part }, ...(await outerBoards(parent!.board))];
}

/** Ids of the parts of this board whose insides are already drawn. */
export async function drawnInside(id: string) {
  const below = (await savedIds()).filter((other) => other.startsWith(`${id}~`));
  return below.map((other) => other.slice(id.length + 1)).filter((part) => !isInside(part));
}

/** Deletes every board inside this one. */
export async function forgetInside(id: string) {
  const below = (await savedIds()).filter((other) => other.startsWith(`${id}~`));
  await Promise.all(below.map((other) => rm(boardFile(other), { force: true })));
}

export async function deleteBoards(id: string) {
  await forgetInside(id);
  await rm(boardFile(id), { force: true });
}

async function savedIds() {
  const names = await readdir(BOARDS_DIR).catch(() => [] as string[]);
  return names.filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -".json".length));
}
