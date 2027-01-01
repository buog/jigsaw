import type { Board } from "../../shared/board";
import { ALL_TABLES, insideId } from "../../shared/board-id";
import { isStore } from "../../shared/basics";
import { boardsInside, loadBoard } from "./boards";

type Drawn = { id: string; board: Board };

/** Every board of a project that can be looked at without drawing anything, with the maps of its tables. */
export async function drawnBoards(project: string): Promise<Drawn[]> {
  const saved = new Set((await boardsInside(project)).map(({ id }) => id));
  async function from(id: string): Promise<Drawn[]> {
    const board = await loadBoard(id);
    if (!board) return [];
    // A table has no inside. Maps are not saved, so any store may have one.
    const inside = board.map
      ? board.map === "main"
        ? [insideId(id, ALL_TABLES)]
        : []
      : board.parts
          .filter((part) => isStore(part) || saved.has(insideId(id, part.id)))
          .map((part) => insideId(id, part.id));
    return [{ id, board }, ...(await Promise.all(inside.map(from))).flat()];
  }
  return from(project);
}
