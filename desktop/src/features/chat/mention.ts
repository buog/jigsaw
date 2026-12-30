import type { Part } from "@shared/board";

export type Mention = { part: Part } | { file: string };
export const mentionText = (mention: Mention) => ("part" in mention ? mention.part.name : mention.file);

const MAX_PARTS = 5;
const MAX_SHOWN = 8;

/** What is being typed after an @ right before the caret, and where that @ is. */
export function mentionAt(text: string, caret: number) {
  const found = /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));
  return found && { from: caret - found[1].length - 1, query: found[1] };
}

/** The parts and files that fit, parts first. The best match of each comes first. */
export function mentionsFor(query: string, parts: Part[], files: string[]): Mention[] {
  const typed = query.toLowerCase();
  const best = <T>(items: T[], score: (item: T) => number) =>
    items
      .map((item) => ({ item, score: score(item) }))
      .filter((one) => one.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item);
  const someParts = best(parts, ({ name }) => scoreOf(name.toLowerCase(), typed)).slice(0, MAX_PARTS);
  const someFiles = best(files, (file) => {
    const path = file.toLowerCase();
    const name = scoreOf(path.slice(path.lastIndexOf("/") + 1), typed);
    return name ? name + 1 : path.includes(typed) ? 1 : 0;
  }).slice(0, MAX_SHOWN - someParts.length);
  return [...someParts.map((part) => ({ part })), ...someFiles.map((file) => ({ file }))];
}

/** 2 if the name starts with it, 1 if it is anywhere in it. */
const scoreOf = (name: string, typed: string) => (name.startsWith(typed) ? 2 : name.includes(typed) ? 1 : 0);

/** The text with the mention in place of what was typed, and where the caret goes. */
export function withMention(text: string, from: number, caret: number, mention: Mention) {
  const start = `${text.slice(0, from)}@${mentionText(mention)} `;
  return { text: start + text.slice(caret).replace(/^ /, ""), caret: start.length };
}
