import type { Board, Part, Wire } from "@shared/board";
import { canLookInside } from "@shared/inside";

/**
 * Whether a card opens. An inside that is ready always does, such as the tables of a database, even when Claude saw
 * nothing there worth drawing.
 */
export const opens = (boardId: string, part: Part, drawnInside: string[]) =>
  drawnInside.includes(part.id) || canLookInside(boardId, part);

export const findPart = (board: Board, id: string | null) => board.parts.find((p) => p.id === id) ?? null;

export const findGroup = (board: Board, id: string | null) => board.groups.find((g) => g.id === id) ?? null;

export const partsIn = (board: Board, groupId: string) => board.parts.filter((p) => p.group === groupId);

/** The parts to keep in view for a part: it and its neighbours. */
export const partsAround = (board: Board, partId: string) => [partId, ...neighboursOf(board, partId)];

export type Connection = { wire: Wire; other: Part; outgoing: boolean };

export function connectionsOf(board: Board, partId: string): Connection[] {
  return board.wires.flatMap((wire) => {
    const outgoing = wire.from === partId;
    if (!outgoing && wire.to !== partId) return [];
    const other = findPart(board, outgoing ? wire.to : wire.from);
    return other ? { wire, other, outgoing } : [];
  });
}

export const neighboursOf = (board: Board, partId: string) =>
  connectionsOf(board, partId).map((c) => c.other.id);
