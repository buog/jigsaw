import { expect, it } from "vitest";
import { hintFor, USED } from "@/features/hints/hints";

const rest = { telling: false, selected: false, hasInside: false };

it("tells what is useful now", () => {
  expect(hintFor(rest, {})).toBe("zoom");
  expect(hintFor({ ...rest, selected: true }, {})).toBe("walk");
  expect(hintFor({ ...rest, selected: true, hasInside: true }, {})).toBe("inside");
  expect(hintFor({ telling: true, selected: true, hasInside: true }, {})).toBe("steps");
});

it("goes on to the next once one was used, and stops in the end", () => {
  expect(hintFor(rest, { zoom: USED })).toBe("find");
  expect(hintFor(rest, { zoom: 2 })).toBe("zoom");
  expect(hintFor(rest, { zoom: 3, find: 3 })).toBeNull();
});
