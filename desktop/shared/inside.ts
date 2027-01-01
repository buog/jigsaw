import type { Board, Part } from "./board";
import { canGoDeeper, isShared } from "./board-id";

/** Whether a part is better read as code than as another board. */
const endsInCode = (boardId: string, part: Part) => !!part.leaf || !canGoDeeper(boardId);

/** People and outside services have no inside to read here, and neither has anything without its code. */
export const canLookInside = (boardId: string, part: Part) =>
  !isShared(boardId) && !endsInCode(boardId, part) && part.kind !== "person" && part.kind !== "external";

/** The inside of a part is called what the part is called, whatever name Claude gave it. */
export function namedAfterPart(inside: Board, outer: Board, partId: string): Board {
  const part = outer.parts.find((p) => p.id === partId);
  return part ? { ...inside, name: part.name } : inside;
}
