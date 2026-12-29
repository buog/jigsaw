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
      block.type !== "paragraph"
        ? []
        : block.content.flatMap((p) => (p.type === "reference" ? [p.file] : [])),
    );
  expect(files("It is read here (README.md:3, src/a.ts:5).")).toEqual(["README.md", "src/a.ts"]);
  expect(files("See app/(shop)/page.tsx:7.")).toEqual(["app/(shop)/page.tsx"]);
});

it("reads headings, lists and tables", () => {
  const text = (words: string) => [{ type: "text", text: words }];
  expect(
    parseAnswer(
      "## How\n1. One\n\n2. Two\n   - in it\n\nThen:\n- a\n  more\n\n| A | B |\n|---|---|\n| 1 | 2 |",
    ),
  ).toEqual([
    { type: "heading", content: text("How") },
    {
      type: "list",
      ordered: true,
      items: [
        { depth: 0, content: text("One") },
        { depth: 0, content: text("Two") },
        { depth: 1, content: text("in it") },
      ],
    },
    { type: "paragraph", content: text("Then:") },
    { type: "list", ordered: false, items: [{ depth: 0, content: [...text("a"), ...text(" more")] }] },
    {
      type: "table",
      rows: [
        [text("A"), text("B")],
        [text("1"), text("2")],
      ],
    },
  ]);
});
