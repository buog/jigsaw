/** Everything sits on this grid, so wires line up and gutters hold a whole number of lanes. */
export const GRID = 14;
export const CARD_WIDTH = 17 * GRID;
export const CARD_HEIGHT = 5 * GRID;
export const CARD_GAP = 4 * GRID;
export const COLUMN_GAP = 5 * GRID;
export const GROUP_GAP = 4 * GRID;
export const GROUP_PADDING = 2 * GRID;
export const GROUP_HEADER = 3 * GRID;

export const snapDown = (value: number) => Math.floor(value / GRID) * GRID;
