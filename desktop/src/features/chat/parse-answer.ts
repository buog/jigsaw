/** The few kinds of formatting an answer may use. Anything else stays plain text, never HTML. */
export type Inline =
  | { type: "text" | "code" | "strong"; text: string }
  | { type: "reference"; file: string; line: number }
  | { type: "link"; text: string; url: string };
/** Code between fences. The language is what was written after the first one. */
export type Fence = { type: "fence"; text: string; language?: string };
/** An item can hold code of its own, and go on after it. */
export type Item = { depth: number; content: Inline[]; more?: (Fence | Paragraph)[] };
type Paragraph = { type: "paragraph"; content: Inline[] };
export type Block =
  | Paragraph
  | { type: "heading"; content: Inline[] }
  /** `start` is its first number, if that is not 1. */
  | { type: "list"; ordered: boolean; start?: number; items: Item[] }
  | { type: "table"; rows: Inline[][][] }
  | Fence;

/** Brackets in a path come in pairs, as in "app/(shop)/page.tsx". A lone one belongs to the sentence. */
const REFERENCE =
  /`?((?:(?:[\w.@[\]-]|\([\w.@-]+\))+\/)*(?:[\w.@[\]-]|\([\w.@-]+\))+\.[a-zA-Z]\w*):(\d+)(?:-\d+)?`?/g;
const MARKS = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/;
/** Only pages on the web. What is in the brackets of a link to anything else is shown as text. */
const LINK =
  /\[([^[\]\n]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)|(https?:\/\/[^\s<>()`*"]*[^\s<>()`*".,:;!?'])/g;
/** A link stands out enough by itself. */
const BOLD_LINK = /\*\*(\[[^[\]\n]+\]\([^()\s]+\))\*\*/g;
const WEB = /^https?:\/\/[^\s]+$/i;

const FENCE = /^(\s*)(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/;
const HEADING = /^#{1,6}\s+(.*)$/;
const ITEM = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const ROW = /^\s*\|(.*?)\|?\s*$/;
/** The line between the head of a table and its rows. */
const RULE = /^[\s|:-]+$/;
const SPACES_PER_LEVEL = 2;

/** Works on half-written answers too: an unfinished fence is still a fence. */
export function parseAnswer(answer: string): Block[] {
  const blocks: Block[] = [];
  /** Whether the next line can still belong to the last block. */
  let open = false;
  const lines = answer.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = FENCE.exec(line);
    if (fence) {
      const [, indent, marks, language] = fence;
      const ends = (l: string) => l.trim().startsWith(marks) && !l.trim().replaceAll(marks[0], "");
      const end = lines.findIndex((l, at) => at > i && ends(l));
      const code = lines.slice(i + 1, end < 0 ? undefined : end);
      const block: Fence = {
        type: "fence",
        // Code in a step is as far in as the step.
        text: code
          .map((l) => (l.slice(0, indent.length).trim() ? l.trimStart() : l.slice(indent.length)))
          .join("\n")
          .trimEnd(),
        ...(language && { language }),
      };
      const list = blocks.at(-1);
      if (indent && list?.type === "list") (list.items.at(-1)!.more ??= []).push(block);
      else blocks.push(block);
      i = end < 0 ? lines.length : end;
      open = false;
      continue;
    }
    const wasOpen = open;
    const last = open ? blocks.at(-1) : undefined;
    open = line.trim() !== "";
    if (!open) continue;
    const list = blocks.at(-1);
    const heading = HEADING.exec(line);
    const item = ITEM.exec(line);
    const row = ROW.exec(line);
    if (heading) {
      blocks.push({ type: "heading", content: parseInline(heading[1]) });
      open = false;
    } else if (item) {
      const [, indent, number, words] = item;
      const depth = Math.floor(indent.length / SPACES_PER_LEVEL);
      const next = { depth, content: parseInline(words) };
      // Items may have empty lines between them.
      if (list?.type === "list" && (depth > 0 || list.ordered === !!number)) list.items.push(next);
      else {
        const start = Number(number ?? 1);
        blocks.push({ type: "list", ordered: !!number, ...(start !== 1 && { start }), items: [next] });
      }
    } else if (row) {
      const cells = row[1].split("|").map((cell) => parseInline(cell.trim()));
      if (last?.type !== "table") blocks.push({ type: "table", rows: [cells] });
      else if (!RULE.test(line)) last.rows.push(cells);
    } else if (/^\s/.test(line) && list?.type === "list" && list.items.at(-1)!.more) {
      // Goes on with a step after the code in it.
      const more = list.items.at(-1)!.more!;
      const before = wasOpen ? more.at(-1) : undefined;
      const content = parseInline(line.trim());
      if (before?.type === "paragraph") before.content.push({ type: "text", text: " " }, ...content);
      else more.push({ type: "paragraph", content });
    } else if (last?.type === "paragraph") last.content.push(...parseInline(`\n${line}`));
    else if (last?.type === "list") last.items.at(-1)!.content.push(...parseInline(` ${line.trim()}`));
    else blocks.push({ type: "paragraph", content: parseInline(line) });
  }
  return blocks;
}

function parseInline(marked: string): Inline[] {
  const text = marked.replace(BOLD_LINK, "$1");
  const content: Inline[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, words, target, bare] = match;
    // In code, brackets are just brackets.
    if ((text.slice(0, match.index).split("`").length - 1) % 2) continue;
    const url = target ?? bare;
    content.push(...parseReferences(text.slice(last, match.index)));
    if (WEB.test(url)) content.push({ type: "link", text: (words ?? bare).replaceAll("`", ""), url });
    else {
      const [found, ...others] = parseReferences(target);
      // Such as [settings.ts](src/settings.ts:9), as Claude Code writes them.
      if (found?.type === "reference" && !others.length) content.push(found);
      else content.push(...parseReferences(words));
    }
    last = match.index + whole.length;
  }
  return [...content, ...parseReferences(text.slice(last))];
}

function parseReferences(text: string): Inline[] {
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
