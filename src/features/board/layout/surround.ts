import type { Board } from "@shared/board";
import type { OuterBoard } from "@shared/protocol";
import type { Box } from "@/lib/geometry";
import { arrange } from "./arrange";
import { GROUP_HEADER, GROUP_PADDING, snapDown } from "./grid";
import { routeWires } from "./route-wires";
import { mapValues, translate } from "./translate";
import type { Layout, Placement } from "./types";

/** An outer board, opened up around the part we are inside. Its boxes use the inner board's coordinates. */
export type Surrounding = { board: Board; part: string; layout: Layout };

/** Places every outer board around the inner one, nearest first. All of them keep their normal size. */
export function surround(inner: Box, outers: OuterBoard[]): Surrounding[] {
  // All tables of a database are the inside of its map, not of a card on it, so there is nothing to open up.
  if (outers.some(({ board, part }) => !board.parts.some((p) => p.id === part))) return [];
  let content = inner;
  return outers.map(({ board, part }) => {
    const size = { w: content.w + 2 * GROUP_PADDING, h: content.h + GROUP_HEADER + GROUP_PADDING };
    const placement = expandPart(arrange(board), part, size);
    const panel = placement.parts[part];
    const dx = content.x - GROUP_PADDING - panel.x;
    const dy = content.y - GROUP_HEADER - panel.y;
    const layout = translate({ ...placement, wires: routeWires(board, placement) }, dx, dy);
    content = layout;
    return { board, part, layout };
  });
}

/** Grows one card and pushes everything else out of its way, keeping the arrangement. */
export function expandPart(placement: Placement, part: string, size: { w: number; h: number }): Placement {
  const card = placement.parts[part];
  const mapX = stretch(card.x, card.w, Math.max(size.w, card.w));
  const mapY = stretch(card.y, card.h, Math.max(size.h, card.h));

  const mapEdges = (b: Box): Box => {
    const [x, y] = [mapX(b.x), mapY(b.y)];
    return { x, y, w: mapX(b.x + b.w) - x, h: mapY(b.y + b.h) - y };
  };
  // Other cards keep their size and follow their middle, so they can only move further apart.
  const mapCentre = (b: Box): Box => ({
    ...b,
    x: snapDown(mapX(b.x + b.w / 2) - b.w / 2),
    y: snapDown(mapY(b.y + b.h / 2) - b.h / 2),
  });

  return {
    ...mapEdges(placement),
    groups: mapValues(placement.groups, mapEdges),
    parts: mapValues(placement.parts, (box, id) => (id === part ? mapEdges(box) : mapCentre(box))),
  };
}

/** Stretches one stretch of an axis and shifts everything after it. */
const stretch = (start: number, from: number, to: number) => (value: number) => {
  if (value <= start) return value;
  if (value >= start + from) return value + to - from;
  return start + ((value - start) * to) / from;
};
