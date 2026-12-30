/** Closed leaves only the box to ask in. Half leaves the board free above it. Full covers the board. */
export type ChatSize = "closed" | "half" | "full";
export type OpenSize = Exclude<ChatSize, "closed">;

/** The size the person picked before, or null if they never did. */
export const parseSize = (saved: string | null): OpenSize | null =>
  saved === "half" || saved === "full" ? saved : null;

/** How large the chat opens. Until a size is picked, it leaves the board in view while a change is made there. */
export const sizeToOpen = (picked: OpenSize | null, making: boolean): OpenSize =>
  picked ?? (making ? "half" : "full");

/** The title bar, which the chat never covers. */
const TITLE_BAR = 44;
/** What the box to ask in covers at the bottom of the board, with the space around it. */
const ASK_ROOM = 64;

export const halfHeight = (windowHeight: number) => Math.round((windowHeight - TITLE_BAR) / 2);
/** How much of the board's bottom edge is covered. Behind a full chat the board stays as it was. */
export const roomFor = (size: ChatSize, windowHeight: number) =>
  size === "half" ? halfHeight(windowHeight) : ASK_ROOM;
