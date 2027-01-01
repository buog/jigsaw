import { kindOf } from "@shared/basics";
import type { Part, PartKind } from "@shared/board";
import type { DrawnParts } from "@shared/drawn-parts";

/** A part, and the board it is on. */
export type FoundPart = { id: string; names: string[]; part: Part };

/** Parts under one heading. What was searched for has none, as the best come first wherever they are. */
export type FoundGroup = { title?: string; found: FoundPart[] };

const MAX_SHOWN = 30;

const FILTERS = [
  { id: "apps", name: "Apps", kinds: ["app", "cli"] },
  { id: "servers", name: "Servers", kinds: ["service", "worker"] },
  { id: "ai", name: "AI", kinds: ["agent", "model"] },
  { id: "data", name: "Data", kinds: ["store", "queue"] },
  { id: "code", name: "Code", kinds: ["module"] },
  { id: "outside", name: "Outside", kinds: ["external", "person"] },
] as const satisfies { id: string; name: string; kinds: PartKind[] }[];
export type Filter = "all" | (typeof FILTERS)[number]["id"];

const passes = (part: Part, filter: Filter) =>
  filter === "all" ||
  FILTERS.some(({ id, kinds }) => id === filter && (kinds as readonly PartKind[]).includes(kindOf(part)));

/** The kinds of parts there are to choose from. */
export const filtersFor = (boards: DrawnParts[]): { id: Filter; name: string }[] => [
  { id: "all", name: "All" },
  ...FILTERS.filter(({ id }) => boards.some(({ parts }) => parts.some((part) => passes(part, id)))),
];

/** Where a board is. The project is left out, as it is the same for all of them, except for its own board. */
export const pathOf = ({ names }: Pick<DrawnParts, "names">) => names.slice(1).join(" / ") || names[0];

/** What to list: the best matches, or every part by the board it is on while nothing is typed. This board comes first. */
export function listParts(typed: string, boards: DrawnParts[], here: string, filter: Filter): FoundGroup[] {
  const left = boards
    .map((board) => ({ ...board, parts: board.parts.filter((part) => passes(part, filter)) }))
    .filter(({ parts }) => parts.length)
    .toSorted((a, b) => Number(b.id === here) - Number(a.id === here));
  if (typed.trim()) {
    const found = findParts(typed, left, here);
    return found.length ? [{ found }] : [];
  }
  return left.map((board) => ({
    title: board.id === here ? "On this board" : pathOf(board),
    found: board.parts.map((part) => ({ id: board.id, names: board.names, part })),
  }));
}

/** Without capitals and accents, so "cafe" finds "Café". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The parts with every word that was typed, best first. Of equals, those on this board come first, then outer ones. */
export function findParts(typed: string, boards: DrawnParts[], here: string): FoundPart[] {
  const query = plain(typed).trim();
  if (!query) return [];
  const words = query.split(/\s+/);
  return boards
    .flatMap(({ id, names, parts }) =>
      parts.map((part) => ({ id, names, part, score: scoreOf(part, query, words) })),
    )
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score || Number(b.id === here) - Number(a.id === here) || a.names.length - b.names.length,
    )
    .slice(0, MAX_SHOWN)
    .map(({ id, names, part }) => ({ id, names, part }));
}

/** A name says most about what was meant, then what the card shows, then everything else that is known. */
function scoreOf(part: Part, query: string, words: string[]) {
  const name = plain(part.name);
  if (name === query) return 6;
  if (name.startsWith(query)) return 5;
  const starts = name.split(/[^\p{L}\p{N}]+/u);
  if (words.every((word) => starts.some((start) => start.startsWith(word)))) return 4;
  const has = (text: string) => words.every((word) => text.includes(word));
  if (has(name)) return 3;
  const card = `${name} ${plain([part.short, part.tech, ...(part.basics ?? []).map(({ value }) => value)].join(" "))}`;
  if (has(card)) return 2;
  return has(`${card} ${plain([part.what, ...part.rows.map(({ label }) => label)].join(" "))}`) ? 1 : 0;
}
