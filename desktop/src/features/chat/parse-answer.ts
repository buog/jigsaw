/** The few kinds of formatting an answer may use. Anything else stays plain text, never HTML. */
export type Inline =
  { type: "text" | "code" | "strong"; text: string } | { type: "reference"; file: string; line: number };
export type Block = { type: "paragraph"; content: Inline[] } | { type: "fence"; text: string };

/** Brackets in a path come in pairs, as in "app/(shop)/page.tsx". A lone one belongs to the sentence. */
const REFERENCE =
  /`?((?:(?:[\w.@[\]-]|\([\w.@-]+\))+\/)*(?:[\w.@[\]-]|\([\w.@-]+\))+\.[a-zA-Z]\w*):(\d+)(?:-\d+)?`?/g;
const MARKS = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/;

/** Works on half-written answers too: an unfinished fence is still a fence. */
export function parseAnswer(answer: string): Block[] {
  return answer.split(/^```/m).flatMap((section, i): Block[] => {
    if (i % 2) return [{ type: "fence", text: section.replace(/^[^\n]*\n?/, "").trimEnd() }];
    const paragraphs = section
      .trim()
      .split(/\n{2,}/)
      .filter(Boolean);
    return paragraphs.map((text) => ({ type: "paragraph", content: parseInline(text) }));
  });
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
