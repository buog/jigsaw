import type { Board, Part } from "./board";
import { ALL_TABLES, parentOf, projectName } from "./board-id";

/** The parts of one board, and the way to it: one name per level, the project first. */
export type DrawnParts = { id: string; names: string[]; parts: Part[] };

/** The parts of these boards of a project. A board inside a part that is gone cannot be reached, so it is left out. */
export function drawnParts(boards: { id: string; board: Board }[]): DrawnParts[] {
  const byId = new Map(boards.map(({ id, board }) => [id, board]));
  function namesOf(id: string): string[] | null {
    const parent = parentOf(id);
    if (!parent) return [projectName(id)];
    const outer = byId.get(parent.board);
    const isAllTables = outer?.map && parent.part === ALL_TABLES;
    const name = isAllTables ? "All tables" : outer?.parts.find((part) => part.id === parent.part)?.name;
    const names = name && namesOf(parent.board);
    return names ? [...names, name] : null;
  }
  return boards.flatMap(({ id, board }) => {
    const names = namesOf(id);
    if (!names) return [];
    // A table that is on the map of the main ones is found there.
    const outer = byId.get(parentOf(id)?.board ?? "");
    const known = new Set(outer?.map && outer.parts.map((part) => part.id));
    return [{ id, names, parts: board.parts.filter((part) => !known.has(part.id)) }];
  });
}
