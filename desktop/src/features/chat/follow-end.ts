/** Where a box that scrolls stands. */
export type Place = { top: number; height: number; view: number };

const NEAR_END = 40;
/** Places can be parts of a pixel off. */
const AT_END = 1;
export const fromEnd = ({ top, height, view }: Place) => height - top - view;

/**
 * Whether new text goes on moving a chat to its end, after it scrolled. Any step up by the reader stops that at once, or
 * the next words would pull them back down. Text also moves it up, when it gets shorter for a moment while it is written.
 * More text can hide that again before the scroll is heard of, so places alone do not tell who did it.
 */
export function stillFollows(follows: boolean, now: Place, last: Place, byReader: boolean) {
  if (fromEnd(now) <= AT_END) return true;
  // Nothing else moves it up this far, such as a screen reader that goes back a page.
  const far = last.top - now.top > now.view / 2;
  const resized = now.height < last.height || now.view !== last.view;
  if (now.top < last.top && !resized && (byReader || far)) return false;
  return follows || (now.top > last.top && fromEnd(now) <= NEAR_END);
}
