import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { parseAnswer, type Inline } from "../src/features/chat/parse-answer";

/** What an answer looks like, counted. */
export type Shape = {
  words: number;
  headings: number;
  bullets: number;
  tables: number;
  fences: number;
  /** Places in the code it points at with a line, and how many of those are not there. */
  references: number;
  brokenReferences: number;
  /** Paths without a line, which Jigsaw does not turn into links. */
  barePaths: number;
  /** Formatting that Jigsaw shows as plain characters. */
  unshown: string[];
};

/** Formatting that Claude Code shows and the parser of the app has no kind for. */
const UNSHOWN: Record<string, RegExp> = {
  link: /\[[^\]\n]+\]\([^)\n]+\)/,
  italic: /(?<![*\w])\*[^*\s][^*\n]*\*(?![*\w])/,
  quote: /^>\s/m,
  rule: /^---+$/m,
  "code in a list": /^\s+```/m,
};

export async function shapeOf(text: string, root: string): Promise<Shape> {
  const blocks = parseAnswer(text);
  const inline = blocks.flatMap((block): Inline[] => {
    if (block.type === "list") return block.items.flatMap(({ content }) => content);
    if (block.type === "table") return block.rows.flat(2);
    return block.type === "fence" ? [] : block.content;
  });
  const references = inline.flatMap((piece) => (piece.type === "reference" ? [piece] : []));
  const there = await Promise.all(references.map(({ file, line }) => isThere(root, file, line)));
  const codes = inline.flatMap((piece) => (piece.type === "code" ? [piece.text] : []));
  const paths = await Promise.all(
    codes.filter((code) => code.includes("/")).map((code) => exists(root, code)),
  );
  const outside = text.replace(/^```[\s\S]*?^```/gm, "").replace(/`[^`\n]+`/g, "");
  return {
    words: outside.split(/\s+/).filter(Boolean).length,
    headings: blocks.filter(({ type }) => type === "heading").length,
    bullets: blocks.reduce((sum, block) => sum + (block.type === "list" ? block.items.length : 0), 0),
    tables: blocks.filter(({ type }) => type === "table").length,
    fences: blocks.filter(({ type }) => type === "fence").length,
    references: references.length,
    brokenReferences: there.filter((one) => !one).length,
    barePaths: paths.filter(Boolean).length,
    unshown: Object.entries(UNSHOWN).flatMap(([name, pattern]) => (pattern.test(outside) ? name : [])),
  };
}

const exists = (root: string, file: string) =>
  access(path.join(root, file)).then(
    () => true,
    () => false,
  );
async function isThere(root: string, file: string, line: number) {
  const text = await readFile(path.join(root, file), "utf8").catch(() => null);
  return text !== null && line > 0 && line <= text.split("\n").length;
}
