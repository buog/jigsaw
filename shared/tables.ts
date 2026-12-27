import type { Fact } from "./databases";

/** A database table as its migrations leave it. */
export type Column = {
  name: string;
  type: string;
  primary: boolean;
  optional: boolean;
  /** The table it points at. */
  references?: string;
};
export type Table = { name: string; columns: Column[] };

/** One table pointing at another, seen from one of the two. */
export type TableLink = {
  column: string;
  /** The table on the other end, by its part id and name. */
  id: string;
  name: string;
  outgoing: boolean;
};
/** What the card of a table lists: a column, or how many more there are. */
export type CardLine = { text: string; note?: string; primary?: boolean };
/** The tables behind a part, which its map shows. */
export type PartTables = {
  tables: { id: string; name: string; columns: number }[];
  /** The rows of the part that these tables stand for. */
  rows: string[];
  /** How many tables the database has, if the map leaves some out. */
  total?: number;
  facts: Fact[];
};
