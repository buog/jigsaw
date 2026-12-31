import { expect, it } from "vitest";
import { stillFollows } from "@/features/chat/follow-end";

const END = { top: 600, height: 1000, view: 400 };
const at = (top: number, more: Partial<typeof END> = {}) => ({ ...END, top, ...more });

it("lets go of the end at the first small step up, so new text does not pull the reader back", () => {
  expect(stillFollows(true, at(595), END)).toBe(false);
  // More text came in at the same moment.
  expect(stillFollows(true, at(595, { height: 1040 }), END)).toBe(false);
  expect(stillFollows(false, at(590), at(595))).toBe(false);
});
it("follows again once the reader comes back near the end", () => {
  expect(stillFollows(false, at(500), at(450))).toBe(false);
  expect(stillFollows(false, at(570), at(500))).toBe(true);
  expect(stillFollows(false, END, at(500))).toBe(true);
});
it("goes on when only the text or the box changed its size", () => {
  expect(stillFollows(true, at(600, { height: 1200 }), END)).toBe(true);
  expect(stillFollows(true, at(500, { height: 950 }), END)).toBe(true);
  expect(stillFollows(true, at(560, { view: 420 }), END)).toBe(true);
});
