import { createHash } from "node:crypto";
import type { Board, Found, Wire } from "../../shared/board";
import type { Fact } from "../../shared/databases";
import type { CardLine, Column, PartTables, Table, TableLink } from "../../shared/tables";
import { shortName } from "./sql-tables";

/** How many columns the cards of one board show together, so a board with few tables shows more of each. */
const LINES_PER_BOARD = 90;
const MIN_LINES = 6;
const MAX_LINES = 14;

/** With more tables than this, the map first shows the main ones. */
const MAX_AT_ONCE = 14;

/** What the map says about its database, besides the tables themselves. */
type About = {
  outer: Board;
  /** The database, as the outer board calls it. */
  name: string;
  /** What it is for, in the words of the outer board. */
  what: string;
  /** What kind of database it is, if known, and where the code defines it. */
  type?: string;
  folder: string;
  /** The tables that matter here, by full name, with what each is for if the outer board says so. */
  uses: Map<string, string>;
  /** What the outer board lists that these tables stand for. */
  rows: string[];
  /** Whether every table of the database belongs here, not only the ones in use. */
  whole: boolean;
  /** The code that makes a table. */
  proofOf(table: string): Found[];
};
export type TableMap = {
  board: Board;
  /** Every table of the database, if the board leaves some out that belong here. */
  all?: () => Board;
  used: PartTables;
};

/** Draws tables from what the code says alone: the ones that matter and those they point at, with their columns. */
export function mapTables(tables: Table[], about: About): TableMap {
  const { uses, whole } = about;
  const main = tables.filter((table) => uses.has(table.name));
  const wanted = new Set(main.flatMap((t) => [t.name, ...t.columns.map((c) => c.references)]));
  const relevant = tables.filter((t) => wanted.has(t.name));
  const belong = whole ? tables : relevant;
  const shown = belong.length <= MAX_AT_ONCE ? belong : whole ? relevant : mostUsed(main, uses);
  const more = shown.length < belong.length;
  const name = nameOf(about);
  const facts = factsOf(about, belong.length, tables.length);

  const room = Math.min(MAX_LINES, Math.max(MIN_LINES, Math.round(LINES_PER_BOARD / shown.length)));
  const parts = partsFor(shown, about).map((part) => ({ ...part, lines: columnLines(part.columns, room) }));
  const total = more ? belong.length : undefined;
  return {
    board: toBoard(about, {
      map: "main",
      name,
      summary: about.what,
      facts,
      total,
      parts,
      wires: wiresFor(shown),
      groups: [],
    }),
    all: more ? () => drawAll(belong, about, tables.length) : undefined,
    used: {
      rows: about.rows,
      facts,
      total,
      tables: [...uses.keys()].flatMap((key) => {
        const table = shown.find((t) => t.name === key);
        return table ? [{ ...nameTables(shown).get(key)!, columns: table.columns.length }] : [];
      }),
    },
  };
}

/** "Database" alone means all of it, so what a part uses of it says whose it is. Other names already say enough. */
const nameOf = ({ name, whole, outer }: About) =>
  !whole && name.toLowerCase() === "database" ? `${name} for ${outer.name}` : name;

/** What someone asks first about a database, one line each. */
function factsOf({ type, whole, folder }: About, belong: number, inDatabase: number): Fact[] {
  const facts = [
    { label: "Type", value: type },
    { label: "Tables", value: whole ? `${inDatabase}` : `${belong} of ${inDatabase}` },
    { label: "Defined in", value: folder === "." ? undefined : folder },
  ];
  return facts.flatMap(({ label, value }) => (value ? { label, value } : []));
}
const shareOf = (count: number, inDatabase: number) =>
  `${count} of the ${inDatabase} tables in the whole database.`;

/** The outer board names the most used first. */
function mostUsed(main: Table[], uses: Map<string, string>) {
  const order = [...uses.keys()];
  return main.toSorted((a, b) => order.indexOf(a.name) - order.indexOf(b.name)).slice(0, MAX_AT_ONCE);
}

/** Every table by name alone, grouped by what they are about. */
function drawAll(tables: Table[], about: About, inDatabase: number): Board {
  const areas = areasOf(tables);
  const areaOf = new Map(areas.flatMap((area) => area.tables.map((table) => [table.name, area.id])));
  const parts = partsFor(tables, about).map((part, i) => ({ ...part, group: areaOf.get(tables[i].name)! }));
  const groups = areas.map(({ id, label }) => ({ id, label }));
  const summary = about.whole
    ? `All ${tables.length} tables of the whole database.`
    : shareOf(tables.length, inDatabase);
  return toBoard(about, { map: "all", name: "All tables", summary, parts, wires: wiresFor(tables), groups });
}

function partsFor(tables: Table[], { uses, proofOf }: About) {
  const names = nameTables(tables);
  const links = linksBetween(tables);
  return tables.map((table) => {
    const use = uses.get(table.name) ?? "";
    return {
      ...names.get(table.name)!,
      group: "",
      kind: "store" as const,
      short: use,
      what: use,
      rows: [],
      leaf: true,
      proof: proofOf(table.name),
      columns: table.columns,
      lines: [] as CardLine[],
      links: linksOf(table, links, names),
    };
  });
}

type Drawn = Pick<Board, "map" | "name" | "summary" | "facts" | "total" | "parts" | "wires" | "groups">;
function toBoard({ outer }: About, drawn: Drawn): Board {
  const { repo, sha } = outer;
  const version = createHash("sha256").update(JSON.stringify(drawn)).digest("hex").slice(0, 12);
  // The window takes a board with another `madeAt` for a new one.
  return { ...drawn, repo, sha, flows: [], questions: [], dropped: 0, madeAt: `${outer.madeAt} ${version}` };
}

type Area = { id: string; label: string; tables: Table[] };

/** Tables whose names start with the same word. One without company joins the area it has most links with. */
function areasOf(tables: Table[]): Area[] {
  const families = Map.groupBy(tables, (table) => firstWord(table.name));
  const large = new Set([...families].flatMap(([word, members]) => (members.length > 1 ? word : [])));
  const links = linksBetween(tables);
  const homeOf = (table: Table) => {
    const word = firstWord(table.name);
    if (large.has(word)) return word;
    const beside = links.flatMap(({ from, to }) => (from === table ? to : to === table ? from : []));
    const words = beside.map((other) => firstWord(other.name)).filter((other) => large.has(other));
    const count = (other: string) => words.filter((w) => w === other).length;
    return words.toSorted((a, b) => count(b) - count(a))[0] ?? "";
  };
  const homes = [...Map.groupBy(tables, homeOf)].sort(([a], [b]) => Number(!a) - Number(!b));
  return homes.map(([word, members]) => ({
    id: word ? toId(word) : "other_tables",
    label: word ? areaName(word, members) : "Other",
    tables: members,
  }));
}

/** `run_steps` and `runs` both start with "run". */
function firstWord(table: string) {
  const word = shortName(table).toLowerCase().split("_").find(Boolean) ?? "";
  return word.length < 4 ? word : word.replace(/ies$/, "y").replace(/([^s])s$/, "$1");
}

/** Called after its main table, such as "Runs", or else after the word its tables share. */
function areaName(word: string, members: Table[]) {
  const main = members
    .map((table) => shortName(table.name))
    .find((name) => !name.includes("_") && firstWord(name) === word);
  if (!main && word.length < 4) return word.toUpperCase();
  const name = main ?? word;
  return name[0].toUpperCase() + name.slice(1);
}

type Link = { from: Table; to: Table; column: string };
function linksBetween(tables: Table[]): Link[] {
  const known = new Map(tables.map((table) => [table.name, table]));
  return tables.flatMap((from) =>
    from.columns.flatMap(({ name, references }) => {
      const to = references && known.get(references);
      return to ? [{ from, to, column: name }] : [];
    }),
  );
}

type Names = Map<string, { id: string; name: string }>;
/** Tables go by their short name, and by their schema too where two share one. */
function nameTables(tables: Table[]): Names {
  const shared = Map.groupBy(tables, (table) => shortName(table.name).toLowerCase());
  return new Map(
    tables.map((table) => {
      const alone = shared.get(shortName(table.name).toLowerCase())!.length === 1;
      const name = alone ? shortName(table.name) : table.name;
      return [table.name, { id: toId(name), name }];
    }),
  );
}
function toId(name: string) {
  const id = name.toLowerCase().replace(/[^a-z0-9_]+/g, "_");
  return /^[a-z]/.test(id) ? id : `t${id}`;
}

/** Every link of a table, from either end. */
const linksOf = (table: Table, links: Link[], names: Names) =>
  links.flatMap(({ from, to, column }): TableLink[] => [
    ...(from === table ? [{ ...names.get(to.name)!, column, outgoing: true }] : []),
    ...(to === table ? [{ ...names.get(from.name)!, column, outgoing: false }] : []),
  ]);

/** One line for two tables, however many columns link them. A table that points at itself says so in its columns. */
function wiresFor(tables: Table[]): Wire[] {
  const names = nameTables(tables);
  const wires = linksBetween(tables)
    .filter(({ from, to }) => from !== to)
    .map(({ from, to, column }): Wire => {
      const [a, b] = [names.get(from.name)!.id, names.get(to.name)!.id];
      return { id: `${a}__${b}`, from: a, to: b, label: column, proof: { file: "", quote: "", line: 0 } };
    });
  return [...new Map(wires.map((wire) => [wire.id, wire])).values()];
}

/** The columns that hold a table together first: its key, then its links. The rest in their own order. */
function columnLines(columns: Column[], room: number): CardLine[] {
  const rank = (column: Column) => (column.primary ? 0 : column.references ? 1 : 2);
  const sorted = columns.toSorted((a, b) => rank(a) - rank(b));
  const shown = sorted.length > room ? sorted.slice(0, room - 1) : sorted;
  const lines = shown.map(({ name, type, primary, references }): CardLine => ({
    text: name,
    note: references ? `→ ${shortName(references)}` : type,
    ...(primary && { primary }),
  }));
  const left = sorted.length - shown.length;
  return left ? [...lines, { text: `+ ${left} more` }] : lines;
}
