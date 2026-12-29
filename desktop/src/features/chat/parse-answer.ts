/** The few kinds of formatting an answer may use. Anything else stays plain text, never HTML. */
export type Inline =
  { type: "text" | "code" | "strong"; text: string } | { type: "reference"; file: string; line: number };
export type Block =
  | { type: "paragraph" | "heading"; content: Inline[] }
  | { type: "list"; ordered: boolean; items: { depth: number; content: Inline[] }[] }
  | { type: "table"; rows: Inline[][][] }
  | { type: "fence"; text: string };

/** Brackets in a path come in pairs, as in "app/(shop)/page.tsx". A lone one belongs to the sentence. */
const REFERENCE =
  /`?((?:(?:[\w.@[\]-]|\([\w.@-]+\))+\/)*(?:[\w.@[\]-]|\([\w.@-]+\))+\.[a-zA-Z]\w*):(\d+)(?:-\d+)?`?/g;
const MARKS = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/;

/** Works on half-written answers too: an unfinished fence is still a fence. */
export function parseAnswer(answer: string): Block[] {
  return answer
    .split(/^```/m)
    .flatMap((section, i): Block[] =>
      i % 2 ? [{ type: "fence", text: section.replace(/^[^\n]*\n?/, "").trimEnd() }] : parseText(section),
    );
}

const HEADING = /^#{1,6}\s+(.*)$/;
const ITEM = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const ROW = /^\s*\|(.*?)\|?\s*$/;
/** The line between the head of a table and its rows. */
const RULE = /^[\s|:-]+$/;
const SPACES_PER_LEVEL = 2;

function parseText(text: string): Block[] {
  const blocks: Block[] = [];
  /** Whether the next line can still belong to the last block. */
  let open = false;
  for (const line of text.split("\n")) {
    const last = open ? blocks.at(-1) : undefined;
    open = line.trim() !== "";
    if (!open) continue;
    const heading = HEADING.exec(line);
    const item = ITEM.exec(line);
    const row = ROW.exec(line);
    if (heading) {
      blocks.push({ type: "heading", content: parseInline(heading[1]) });
      open = false;
    } else if (item) {
      const [, indent, number, words] = item;
      const depth = Math.floor(indent.length / SPACES_PER_LEVEL);
      // Items may have empty lines between them.
      const list = blocks.at(-1);
      const next = { depth, content: parseInline(words) };
      if (list?.type === "list" && (depth > 0 || list.ordered === !!number)) list.items.push(next);
      else blocks.push({ type: "list", ordered: !!number, items: [next] });
    } else if (row) {
      const cells = row[1].split("|").map((cell) => parseInline(cell.trim()));
      if (last?.type !== "table") blocks.push({ type: "table", rows: [cells] });
      else if (!RULE.test(line)) last.rows.push(cells);
    } else if (last?.type === "paragraph") last.content.push(...parseInline(`\n${line}`));
    else if (last?.type === "list") last.items.at(-1)!.content.push(...parseInline(` ${line.trim()}`));
    else blocks.push({ type: "paragraph", content: parseInline(line) });
  }
  return blocks;
}

function parseInline(text: string): Inline[] {
  const content: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(REFERENCE)) {
    content.push(...parseMarks(text.slice(last, match.index)));
    content.push({ type: "reference", file: match[1], line: Number(match[2]) });
    last = match.index + match[0].length;
  }
  return [...content, ...parseMarks(text.slice(last))];
}

const parseMarks = (text: string): Inline[] =>
  text
    .split(MARKS)
    .filter(Boolean)
    .map((piece) => {
      if (/^`.+`$/.test(piece)) return { type: "code", text: piece.slice(1, -1) };
      if (/^\*\*.+\*\*$/.test(piece)) return { type: "strong", text: piece.slice(2, -2) };
      return { type: "text", text: piece };
    });
