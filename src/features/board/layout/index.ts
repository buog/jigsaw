import type { Board } from "@shared/board";
import { remember } from "@/lib/remember";
import { arrange } from "./arrange";
import { routeWires } from "./route-wires";
import type { Layout } from "./types";

export { surround, type Surrounding } from "./surround";
export type { Layout } from "./types";

/** Where every group, card and wire of a board goes. */
export const layoutBoard = remember((board: Board): Layout => {
  const placement = arrange(board);
  // Lines between a hundred tables would hide them. Choosing one lights up the tables it is linked with.
  return { ...placement, wires: board.map === "all" ? {} : routeWires(board, placement) };
});
