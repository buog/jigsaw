import type { Board, Part } from "@shared/board";
import { partsIn } from "../model";
import { anneal, swapped } from "./anneal";
import { costOf } from "./cost";
import {
  COLUMN_GAP,
  GRID,
  GROUP_HEADER,
  LINE_HEIGHT,
  LIST_HEADER,
  NAME_HEIGHT,
  NAME_WIDTH,
  snapDown,
  TABLE_WIDTH,
} from "./grid";
import type { Placement } from "./types";

const MAX_COLUMNS = 7;

type Plan = { order: string[]; columns: number };
/** The width of every box, and the room beside and below it. */
type Size = { width: number; beside: number; below: number };

const CARDS: Size = { width: TABLE_WIDTH, beside: COLUMN_GAP, below: 3 * GRID };
const AREAS: Size = { width: NAME_WIDTH + 2 * GRID, beside: 2 * GRID, below: 2 * GRID };

/** The main tables as cards, or all of them as lists of names, one for each group. */
export function arrangeTables(board: Board): Placement {
  if (board.map === "main") {
    const heights = board.parts.map((part) => [part.id, heightOf(part)] as const);
    return pack(board, new Map(heights), CARDS);
  }
  const lists = board.groups.map((group) => ({ ...group, tables: partsIn(board, group.id) }));
  const heights = lists.map(
    ({ id, tables }) => [id, GROUP_HEADER + tables.length * NAME_HEIGHT + GRID] as const,
  );
  // Without lines between them, only the shape of the whole matters.
  const { parts: groups, ...whole } = pack({ ...board, wires: [] }, new Map(heights), AREAS);
  const rows = lists.flatMap(({ id, tables }) =>
    tables.map((table, i) => {
      const { x, y } = groups[id];
      const top = y + GROUP_HEADER + i * NAME_HEIGHT;
      return [table.id, { x: x + GRID, y: top, w: NAME_WIDTH, h: NAME_HEIGHT }] as const;
    }),
  );
  return { ...whole, groups, parts: Object.fromEntries(rows) };
}

/** Room for the name, every line, and a little space below. A whole number of grid cells. */
const heightOf = (part: Part) =>
  LIST_HEADER + snapDown((part.lines?.length ?? 0) * LINE_HEIGHT + 2 * GRID - 1);

/** Places boxes of any height in columns that end close together. */
function pack(board: Board, heights: Map<string, number>, size: Size): Placement {
  const most = Math.min(MAX_COLUMNS, heights.size);
  const best = anneal<Plan>({
    first: { order: [...heights.keys()], columns: Math.ceil(most / 2) },
    mutate: (plan, random) =>
      random() < 0.1
        ? { ...plan, columns: 1 + Math.floor(random() * most) }
        : { ...plan, order: swapped(plan.order, random) },
    place: (plan) => place(plan, heights, size),
    cost: (placement) => costOf(board, placement, []),
  });
  return place(best, heights, size);
}

/** Each box goes in the column that is shortest so far. */
function place({ order, columns }: Plan, heights: Map<string, number>, size: Size): Placement {
  const ends = Array.from({ length: columns }, () => 0);
  const step = size.width + size.beside;
  const parts: Placement["parts"] = {};
  for (const id of order) {
    const column = ends.indexOf(Math.min(...ends));
    const h = heights.get(id)!;
    parts[id] = { x: column * step, y: ends[column], w: size.width, h };
    ends[column] += h + size.below;
  }
  return {
    x: 0,
    y: 0,
    w: columns * step - size.beside,
    h: Math.max(...ends) - size.below,
    groups: {},
    parts,
  };
}
