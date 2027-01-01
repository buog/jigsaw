import { createHash } from "node:crypto";
import { insideId, parentOf, sharedId } from "../../shared/board-id";
import { fromShared, toShare, type Shared } from "../../shared/shared-board";
import { saveBoard } from "./boards";
import { drawnBoards } from "./drawn-boards";

/** A board and what is drawn inside it, without any code. Maps of tables are read from the code, so they stay here. */
export async function boardsToShare(id: string): Promise<Shared> {
  const boards = (await drawnBoards(id)).filter(({ board }) => !board.map);
  const known = new Set(boards.map((one) => one.id));
  const reachable = boards.filter((one) => one.id === id || known.has(parentOf(one.id)!.board));
  if (!reachable.length) throw new Error("There is nothing drawn here to share.");
  return toShare(reachable.map((one) => ({ inside: one.id.slice(id.length + 1), board: one.board })));
}

/** Keeps the boards from a picture as a project of their own, and returns its id. The same picture is the same project. */
export async function addShared(sent: unknown): Promise<string> {
  const boards = fromShared(sent);
  const first = boards?.find(({ inside }) => !inside);
  if (!boards || !first) throw new Error("The board in this picture is damaged, or from a newer Jigsaw.");
  const id = sharedId(first.board.name, createHash("sha256").update(JSON.stringify(boards)).digest("hex"));
  // The project itself comes last, so half of one never shows up in the list.
  for (const { inside, board } of boards) if (inside) await saveBoard(insideId(id, inside), board);
  await saveBoard(id, first.board);
  return id;
}
