import { expect, it } from "vitest";
import { parseAnswer } from "@/features/chat/parse-answer";

it("finds code references, marks and fences", () => {
  expect(parseAnswer("See `src/a.ts:12` for **why**.\n\n```text\nFix it\n```")).toEqual([
    {
      type: "paragraph",
      content: [
        { type: "text", text: "See " },
        { type: "reference", file: "src/a.ts", line: 12 },
        { type: "text", text: " for " },
        { type: "strong", text: "why" },
        { type: "text", text: "." },
      ],
    },
    { type: "fence", text: "Fix it" },
  ]);
});
it("shows a fence that is still being written", () => {
  expect(parseAnswer("Try:\n```\nhalf")).toContainEqual({ type: "fence", text: "half" });
});
it("keeps HTML as text", () => {
  expect(parseAnswer("<b>x</b>")).toEqual([
    { type: "paragraph", content: [{ type: "text", text: "<b>x</b>" }] },
  ]);
});
