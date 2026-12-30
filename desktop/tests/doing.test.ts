import { expect, it } from "vitest";
import { tookSoFar, whileDoing } from "../src/features/chat/doing";

it("says what goes on now, and for how long", () => {
  expect(["Read jobs.ts", "Changed a.ts", "Reading the code"].map(whileDoing)).toEqual([
    "Reading jobs.ts",
    "Changing a.ts",
    "Reading the code",
  ]);
  expect([tookSoFar(5000, 4000), tookSoFar(0, 18_900), tookSoFar(0, 125_000)]).toEqual([
    "0s",
    "18s",
    "2m 5s",
  ]);
});
