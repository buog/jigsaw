import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import type { Board } from "../../shared/board";
import { ALL_TABLES, isBoardId, isInside, parentOf, projectName, repoOf } from "../../shared/board-id";
import { namedAfterPart } from "../../shared/inside";
import type { BoardSummary, OuterBoard } from "../../shared/protocol";
import { isBoard } from "../../shared/saved-board";
import type { PartTables } from "../../shared/tables";
import { codeRoot, folderOf } from "./folders";
import { BOARDS_DIR, boardFile } from "./paths";
import { tableMapOf } from "./tables";

/** A board as it was drawn, or for the inside of a database, the map of its tables. */
export async function loadBoard(id: string): Promise<Board | null> {
  if (!isBoardId(id)) return null;
  const parent = parentOf(id);
  const outer = parent && (await loadBoard(parent.board));
  // A table has no inside. A map of the main ones leads to one of all.
  if (outer?.map) return parent!.part === ALL_TABLES ? allTables(parent!.board) : null;
  const map = outer && (await mapInside(parent!.board, outer, parent!.part))?.board;
  if (map) return map;
  const saved = await savedBoard(id);
  return saved && outer ? namedAfterPart(saved, outer, parent!.part) : saved;
}

/** Every table of the database that a map belongs to. */
async function allTables(mapId: string): Promise<Board | null> {
  const parent = parentOf(mapId)!;
  const board = await loadBoard(parent.board);
  const map = board && (await mapInside(parent.board, board, parent.part));
  return map?.all?.() ?? null;
}

/** The table map of a part. Code that cannot be read counts as having none. */
async function mapInside(id: string, board: Board, partId: string) {
  const part = board.parts.find((p) => p.id === partId);
  if (!part) return null;
  return codeRoot(id)
    .then((root) => tableMapOf(root, board, part, !isInside(id)))
    .catch(() => null);
}

/** The tables behind a part, which its map shows. */
export async function tablesOf(id: string, partId: string): Promise<PartTables | null> {
  const board = await loadBoard(id);
  return (board && (await mapInside(id, board, partId))?.used) ?? null;
}

async function savedBoard(id: string): Promise<Board | null> {
  const saved = await readBoard(id);
  return saved === "damaged" ? null : saved;
}

/** Null if it was never drawn. */
async function readBoard(id: string): Promise<Board | "damaged" | null> {
  try {
    const saved: unknown = JSON.parse(await readFile(boardFile(id), "utf8"));
    return isBoard(saved) ? saved : "damaged";
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "ENOENT" ? null : "damaged";
  }
}

/** Whether a board was drawn but cannot be read. Drawing it again costs usage, so the person is asked first. */
export const isDamaged = async (id: string) => isBoardId(id) && (await readBoard(id)) === "damaged";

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
      if (!board) return damagedProject(id);
      const { repo, name, summary, madeAt } = board;
      return { id, repo, name, summary, madeAt, folder: await folderOf(id) };
    }),
  );
  return all.filter((b) => b !== null).sort((a, b) => b.madeAt.localeCompare(a.madeAt));
}

/** Stays in the list, so that it can be drawn again or removed. */
async function damagedProject(id: string): Promise<BoardSummary | null> {
  const file = await stat(boardFile(id)).catch(() => null);
  if (!file || !isBoardId(id)) return null;
  return {
    id,
    repo: repoOf(id),
    name: projectName(id),
    summary: "The saved board is damaged.",
    madeAt: file.mtime.toISOString(),
    folder: await folderOf(id),
  };
}

/** The boards this one is inside of, nearest first. */
export async function outerBoards(id: string): Promise<OuterBoard[]> {
  const parent = parentOf(id);
  const board = parent && (await loadBoard(parent.board));
  const leadsToAll = !!board?.map && parent?.part === ALL_TABLES;
  if (!board || (!leadsToAll && !board.parts.some((p) => p.id === parent?.part))) return [];
  return [{ board, part: parent!.part }, ...(await outerBoards(parent!.board))];
}

/** Ids of the parts of this board whose insides are already drawn. */
export async function drawnInside(id: string) {
  const board = await loadBoard(id);
  const parts = board?.parts.map((p) => p.id) ?? [];
  const below = (await savedIds()).filter((other) => other.startsWith(`${id}~`));
  const drawn = below.map((other) => other.slice(id.length + 1)).filter((part) => !isInside(part));
  const mapped = await Promise.all(parts.map((part) => mapInside(id, board!, part)));
  return [...new Set([...drawn, ...parts.filter((_, i) => mapped[i])])];
}

/** The saved boards inside this one, as they were drawn, outer ones first. */
export async function boardsInside(id: string) {
  const below = (await savedIds()).filter((other) => other.startsWith(`${id}~`)).sort();
  const all = await Promise.all(below.map(async (other) => ({ id: other, board: await savedBoard(other) })));
  return all.flatMap(({ board, ...inside }) => (board ? { ...inside, board } : []));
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
