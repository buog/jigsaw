import { expect, it } from "vitest";
import { stillFollows, type Place } from "@/features/chat/follow-end";

const END = { top: 600, height: 1000, view: 400 };
const at = (top: number, more: Partial<typeof END> = {}) => ({ ...END, top, ...more });

/** After a scroll by the person who reads it. */
const read = (follows: boolean, now: Place, last: Place) => stillFollows(follows, now, last, true);

it("lets go of the end at the first small step up, so new text does not pull the reader back", () => {
  expect(read(true, at(595), END)).toBe(false);
  // More text came in at the same moment.
  expect(read(true, at(595, { height: 1040 }), END)).toBe(false);
  expect(read(false, at(590), at(595))).toBe(false);
});
it("follows again once the reader comes back near the end", () => {
  expect(read(false, at(500), at(450))).toBe(false);
  expect(read(false, at(570), at(500))).toBe(true);
  expect(read(false, END, at(500))).toBe(true);
});
it("goes on when text got shorter and longer again before the scroll was heard of", () => {
  const last = { top: 297, height: 853, view: 556 };
  const now = { top: 276, height: 879, view: 556 };
  expect(stillFollows(true, now, last, false)).toBe(true);
  expect(stillFollows(true, now, last, true)).toBe(false);
  // Without a wheel or key, but too far for that.
  expect(stillFollows(true, at(300), END, false)).toBe(false);
});
it("goes on when only the text or the box changed its size", () => {
  expect(read(true, at(600, { height: 1200 }), END)).toBe(true);
  expect(read(true, at(500, { height: 950 }), END)).toBe(true);
  expect(read(true, at(560, { view: 420 }), END)).toBe(true);
});
