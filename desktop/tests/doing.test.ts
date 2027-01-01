import { expect, it } from "vitest";
import { tookSoFar, whileDoing, wroteSoFar } from "../src/features/chat/doing";

it("says what goes on now, and for how long", () => {
  expect(["Read jobs.ts", "Changed a.ts", "Searched for “x”", "Reading the code"].map(whileDoing)).toEqual([
    "Reading jobs.ts",
    "Changing a.ts",
    "Searching for “x”",
    "Reading the code",
  ]);
  expect([tookSoFar(5000, 4000), tookSoFar(0, 18_900), tookSoFar(0, 125_000)]).toEqual([
    "0s",
    "18s",
    "2m 5s",
  ]);
});
it("says how much was written so far", () => {
  expect([850, 1234, 12_040].map(wroteSoFar)).toEqual(["850 tokens", "1.2k tokens", "12.0k tokens"]);
});
