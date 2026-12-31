/** Where a box that scrolls stands. */
export type Place = { top: number; height: number; view: number };

const NEAR_END = 40;
/** Places can be parts of a pixel off. */
const AT_END = 1;
export const fromEnd = ({ top, height, view }: Place) => height - top - view;

/**
 * Whether new text goes on moving a chat to its end, after it scrolled. Any step up by the reader stops that at once, or
 * the next words would pull them back down. Text or a box that got smaller also moves it up, but that is not the reader.
 */
export function stillFollows(follows: boolean, now: Place, last: Place) {
  if (fromEnd(now) <= AT_END) return true;
  const resized = now.height < last.height || now.view !== last.view;
  if (now.top < last.top && !resized) return false;
  return follows || (now.top > last.top && fromEnd(now) <= NEAR_END);
}
