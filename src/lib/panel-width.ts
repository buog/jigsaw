import { clamp } from "./geometry";

export const DEFAULT_WIDTH = 340;
export const NARROWEST = 280;
/** What a panel always leaves for the rest of the window. */
const ROOM_BESIDE = 320;

/** The nearest width a panel can have in a window this wide. */
export const fitWidth = (width: number, windowWidth: number) =>
  Math.round(clamp(width, NARROWEST, Math.max(NARROWEST, windowWidth - ROOM_BESIDE)));

/** Reads a saved width, or gives the default when there is none. */
export const parseWidth = (saved: string | null) => Number(saved) || DEFAULT_WIDTH;
