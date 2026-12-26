import type { Board, Group, Part, Wire } from "@shared/board";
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

/** The other groups that a group exchanges something with, and which of their parts it reaches. */
export function groupsBeside(board: Board, groupId: string): { group: Group; parts: Part[] }[] {
  const reached = new Set(partsIn(board, groupId).flatMap((part) => neighboursOf(board, part.id)));
  return board.groups.flatMap((group) => {
    const parts = partsIn(board, group.id).filter((part) => reached.has(part.id));
    return group.id !== groupId && parts.length ? [{ group, parts }] : [];
  });
}

export const neighboursOf = (board: Board, partId: string) =>
  connectionsOf(board, partId).map((c) => c.other.id);
