import type { Board, Part, Wire } from "@shared/board";
import { canGoDeeper } from "@shared/board-id";
import type { Target } from "../navigation/history";

/** Whether a part is better read as code than as another board. */
const endsInCode = (boardId: string, part: Part) => !!part.leaf || !canGoDeeper(boardId);

/** People and outside services have no inside to read here. */
export const canLookInside = (boardId: string, part: Part) =>
  !endsInCode(boardId, part) && part.kind !== "person" && part.kind !== "external";

export const findPart = (board: Board, id: string | null) => board.parts.find((p) => p.id === id) ?? null;

export const partsIn = (board: Board, groupId: string) => board.parts.filter((p) => p.group === groupId);

/** The parts to keep in view for a part (it and its neighbours) or a group. */
export const partsAround = (board: Board, target: Target) =>
  target.type === "part"
    ? [target.id, ...neighboursOf(board, target.id)]
    : partsIn(board, target.id).map((p) => p.id);

export type Connection = { wire: Wire; other: Part; outgoing: boolean };

export function connectionsOf(board: Board, partId: string): Connection[] {
  return board.wires.flatMap((wire) => {
    const outgoing = wire.from === partId;
    if (!outgoing && wire.to !== partId) return [];
    const other = findPart(board, outgoing ? wire.to : wire.from);
    return other ? { wire, other, outgoing } : [];
  });
}

/** What a group exchanges with the rest of the board. `other` is always the part outside it. */
export const connectionsAcross = (board: Board, groupId: string) =>
  partsIn(board, groupId)
    .flatMap((part) => connectionsOf(board, part.id))
    .filter(({ other }) => other.group !== groupId);

export const neighboursOf = (board: Board, partId: string) =>
  connectionsOf(board, partId).map((c) => c.other.id);
