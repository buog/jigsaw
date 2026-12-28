import type { Board } from "@shared/board";
import { parentOf } from "@shared/board-id";
import type { BoardStatus, OuterBoard } from "@shared/protocol";

const known = new Map<string, Board>();

/** The object already in use for a board, unless it has been drawn again or checked against newer code since. */
function reuse(id: string, board: Board): Board {
  const before = known.get(id);
  if (before?.madeAt === board.madeAt && before.sha === board.sha) return before;
  known.set(id, board);
  return board;
}

/**
 * Every reply from the helper is a new copy. This swaps in the objects already on screen, so checking on a drawing
 * never restarts the canvas, and a board that was laid out before need not be laid out again.
 */
export function reuseBoards(id: string, previous: BoardStatus | null, next: BoardStatus): BoardStatus {
  let inside = id;
  const outer = next.outer?.map((level): OuterBoard => {
    inside = parentOf(inside)!.board;
    return { ...level, board: reuse(inside, level.board) };
  });
  const unchanged =
    outer?.length === previous?.outer?.length &&
    outer?.every((level, i) => level.board === previous?.outer?.[i].board);
  return {
    ...next,
    board: next.board && reuse(id, next.board),
    outer: unchanged ? previous?.outer : outer,
  };
}
