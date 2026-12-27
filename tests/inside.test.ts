import { expect, test } from "vitest";
import { namedAfterPart } from "../shared/inside";
import { board } from "./fixtures";

test("the inside of a part has the name of the part, not of the repository", () => {
  const outer = { ...board, name: "Shop", parts: [{ ...board.parts[0]!, id: "jobs", name: "Runs jobs" }] };
  const inside = { ...board, name: "shop" };
  expect(namedAfterPart(inside, outer, "jobs").name).toBe("Runs jobs");
  expect(namedAfterPart(inside, outer, "gone").name).toBe("shop");
});
