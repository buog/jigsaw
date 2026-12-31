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
    { type: "fence", text: "Fix it", language: "text" },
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

it("keeps code inside the step it belongs to, and the steps after it in the same list", () => {
  const text = (words: string) => [{ type: "text", text: words }];
  expect(
    parseAnswer("1. Run this:\n   ```bash\n   if x\n     npm test\n   ```\n   It takes a while.\n2. Look"),
  ).toEqual([
    {
      type: "list",
      ordered: true,
      items: [
        {
          depth: 0,
          content: text("Run this:"),
          more: [
            { type: "fence", text: "if x\n  npm test", language: "bash" },
            { type: "paragraph", content: text("It takes a while.") },
          ],
        },
        { depth: 0, content: text("Look") },
      ],
    },
  ]);
});
it("counts on after code between the steps", () => {
  const lists = parseAnswer("1. One\n\n```\nx\n```\n\n2. Two").filter(({ type }) => type === "list");
  expect(lists).toMatchObject([{ items: [{}] }, { start: 2 }]);
  expect(lists[0]).not.toHaveProperty("start");
});
it("reads links to the web, and no others", () => {
  const inline = (text: string) =>
    parseAnswer(text).flatMap((b) => (b.type === "paragraph" ? b.content : []));
  expect(inline("See [the `git` docs](https://git-scm.com/a_(b)), or https://x.dev/y.")).toEqual([
    { type: "text", text: "See " },
    { type: "link", text: "the git docs", url: "https://git-scm.com/a_(b)" },
    { type: "text", text: ", or " },
    { type: "link", text: "https://x.dev/y", url: "https://x.dev/y" },
    { type: "text", text: "." },
  ]);
  expect(inline("**[a](https://x.dev)**")).toEqual([{ type: "link", text: "a", url: "https://x.dev" }]);
  expect(inline("[run](file:///bin/sh) [x](javascript:alert)")).toEqual([
    { type: "text", text: "run" },
    { type: "text", text: " " },
    { type: "text", text: "x" },
  ]);
  expect(inline("In [settings.ts:9](src/settings.ts:9)")).toContainEqual({
    ...{ type: "reference", file: "src/settings.ts", line: 9 },
  });
  expect(inline("`a[i](b)`")).toEqual([{ type: "code", text: "a[i](b)" }]);
});
