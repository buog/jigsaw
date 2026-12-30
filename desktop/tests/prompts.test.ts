import { expect, it } from "vitest";
import { previousDrawing } from "../helper/claude/prompts";
import { board } from "./fixtures";

it("hands over the last drawing as it was submitted", () => {
  const text = previousDrawing({
    ...board,
    // From when there were more.
    questions: ["One?", "Two?", "Three?"],
    parts: board.parts.map((part) => ({ ...part, tech: "main.ts" })),
  });
  const spec = JSON.parse(text.slice(text.indexOf('{"name"')));
  expect(spec.parts[0].proof).toEqual([{ file: "src/main.ts", quote: "start()" }]);
  expect(spec.wires[0].proof).toEqual({ file: "src/main.ts", quote: "start()" });
  expect(spec.groups).toEqual(board.groups);
  expect(spec.flows).toHaveLength(board.flows.length);
  expect(spec.questions).toEqual(["One?", "Two?"]);
  expect(spec).not.toHaveProperty("sha");
  expect(spec.parts[0]).not.toHaveProperty("tech");
});
