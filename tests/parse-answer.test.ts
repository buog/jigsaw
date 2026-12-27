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

it("leaves the bracket of a sentence out of a file name, but keeps those of a folder", () => {
  const files = (text: string) =>
    parseAnswer(text).flatMap((block) =>
      block.type === "fence" ? [] : block.content.flatMap((p) => (p.type === "reference" ? [p.file] : [])),
    );
  expect(files("It is read here (README.md:3, src/a.ts:5).")).toEqual(["README.md", "src/a.ts"]);
  expect(files("See app/(shop)/page.tsx:7.")).toEqual(["app/(shop)/page.tsx"]);
});
