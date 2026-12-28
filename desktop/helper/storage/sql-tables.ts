import type { Column, Table } from "../../shared/tables";

const NAME = String.raw`(?:"[^"]+"|[\w$]+)`;
const PATH = String.raw`(${NAME}(?:\s*\.\s*${NAME})*)`;
const CREATE = new RegExp(
  String.raw`^create\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?${PATH}\s*\(`,
  "i",
);
const VIEW = new RegExp(
  String.raw`^create\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+(?:if\s+not\s+exists\s+)?${PATH}`,
  "i",
);
const READS = new RegExp(String.raw`\b(?:from|join)[\s(]+(?:only\s+)?${PATH}`, "gi");
const DROP = new RegExp(String.raw`^drop\s+table\s+(?:if\s+exists\s+)?${PATH}`, "i");
const ALTER = new RegExp(String.raw`^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${PATH}\s+`, "i");
const RENAME_TABLE = new RegExp(String.raw`^rename\s+to\s+(${NAME})`, "i");
const RENAME_COLUMN = new RegExp(
  String.raw`^rename\s+(?:column\s+)?(?!constraint\b)(${NAME})\s+to\s+(${NAME})`,
  "i",
);
const DROP_COLUMN = new RegExp(
  String.raw`^drop\s+(?:column\s+)?(?!constraint\b)(?:if\s+exists\s+)?(${NAME})`,
  "i",
);
const ALTER_COLUMN = new RegExp(String.raw`^alter\s+(?:column\s+)?(${NAME})\s+(.*)`, "is");
const ADD = /^add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?(.*)/is;
const CONSTRAINT = /^(constraint|primary\s+key|foreign\s+key|unique|check|exclude|like)\b/i;
const AFTER_TYPE =
  /\s+(?:not\s+null|null|default|primary\s+key|references|unique|check|constraint|generated|collate|autoincrement|auto_increment|comment)\b/i;
const REFERENCES = new RegExp(String.raw`\breferences\s+${PATH}`, "i");

const bare = (name: string) => name.trim().replace(/^"|"$/g, "");
/** `Public."Org"` becomes `Public.Org`. */
const plain = (path: string) => path.split(".").map(bare).join(".");
/** A table by its own name, without the schema it is in. */
export const shortName = (table: string) => table.slice(table.lastIndexOf(".") + 1);

/** Runs migrations on paper, in the order given, and returns the tables they leave. */
export function tablesIn(migrations: string[]): Table[] {
  const tables = new Map<string, Table>();
  for (const statement of migrations.flatMap((sql) => split(withoutComments(sql), ";"))) {
    const created = CREATE.exec(statement);
    const dropped = DROP.exec(statement);
    const altered = ALTER.exec(statement);
    if (created) {
      const name = plain(created[1]);
      if (tables.has(name)) continue;
      const table: Table = { name, columns: [] };
      tables.set(name, table);
      const body = statement.slice(created[0].length, closing(statement, created[0].length));
      for (const item of split(body, ",")) define(table, item);
    } else if (dropped) tables.delete(plain(dropped[1]));
    else if (altered) {
      const table = tables.get(plain(altered[1]));
      if (table)
        for (const change of split(statement.slice(altered[0].length), ",")) alter(tables, table, change);
    }
  }
  return [...tables.values()];
}

/** The tables behind every view, the main one first. A view may read other views. */
export function viewsIn(migrations: string[], tables: Table[]): Map<string, string[]> {
  const known = new Set(tables.map((table) => table.name));
  const reads = new Map<string, string[]>();
  for (const statement of migrations.flatMap((sql) => split(withoutComments(sql), ";"))) {
    const view = VIEW.exec(statement);
    if (view)
      reads.set(
        plain(view[1]),
        [...withoutText(statement).matchAll(READS)].map((match) => plain(match[1])),
      );
  }
  const behind = (name: string, seen: string[]): string[] => {
    if (known.has(name)) return [name];
    if (seen.includes(name)) return [];
    return (reads.get(name) ?? []).flatMap((other) => behind(other, [...seen, name]));
  };
  return new Map([...reads.keys()].map((name) => [name, [...new Set(behind(name, []))]]));
}

function alter(tables: Map<string, Table>, table: Table, change: string) {
  const find = (name: string) => table.columns.find((c) => c.name === bare(name));
  const renamed = RENAME_TABLE.exec(change);
  const column = RENAME_COLUMN.exec(change);
  const dropped = DROP_COLUMN.exec(change);
  const altered = ALTER_COLUMN.exec(change);
  const added = ADD.exec(change);
  if (renamed) {
    tables.delete(table.name);
    table.name = table.name.slice(0, table.name.lastIndexOf(".") + 1) + bare(renamed[1]);
    tables.set(table.name, table);
  } else if (column) {
    const target = find(column[1]);
    if (target) target.name = bare(column[2]);
  } else if (dropped) table.columns = table.columns.filter((c) => c.name !== bare(dropped[1]));
  else if (altered) {
    const target = find(altered[1]);
    const type = /^(?:set\s+data\s+)?type\s+(.*?)(?:\s+using\b.*)?$/is.exec(altered[2]);
    if (!target) return;
    if (type) target.type = typeOf(type[1]);
    if (/^set\s+not\s+null/i.test(altered[2])) target.optional = false;
    if (/^drop\s+not\s+null/i.test(altered[2])) target.optional = true;
  } else if (added) define(table, added[1]);
}

/** Adds a column, or what a constraint says about columns that are already there. */
function define(table: Table, item: string) {
  if (CONSTRAINT.test(item)) return constrain(table, item);
  const [, name, rest] = new RegExp(String.raw`^(${NAME})\s*(.*)`, "s").exec(item) ?? [];
  if (!name || table.columns.some((c) => c.name === bare(name))) return;
  const primary = /\bprimary\s+key\b/i.test(rest);
  const references = REFERENCES.exec(rest);
  const column: Column = {
    name: bare(name),
    type: typeOf(rest),
    primary,
    optional: !primary && !/\bnot\s+null\b/i.test(rest),
  };
  if (references) column.references = plain(references[1]);
  table.columns.push(column);
}

function constrain(table: Table, item: string) {
  const [, kind, names] = /\b(primary|foreign)\s+key\s*\(([^)]*)\)/i.exec(item) ?? [];
  if (!kind) return;
  const members = names.split(",").map(bare);
  const references = REFERENCES.exec(item);
  for (const column of table.columns) {
    if (!members.includes(column.name)) continue;
    if (kind.toLowerCase() === "primary") Object.assign(column, { primary: true, optional: false });
    else if (references) column.references = plain(references[1]);
  }
}

const typeOf = (definition: string) =>
  ` ${definition}`
    .split(AFTER_TYPE)[0]
    .trim()
    .replace(/\s+/g, " ")
    .replaceAll('"', "")
    .replace(/^\w+\.(?=\w)/, "")
    .replace(/^timestamp with time zone$/i, "timestamptz")
    .replace(/^timestamp without time zone$/i, "timestamp")
    .replace(/^character varying/i, "varchar");

/** Quoted text and function bodies, which may hold anything, are skipped as one piece. */
const PIECE = /'(?:[^']|'')*'|"[^"]*"|(\$\w*\$)[\s\S]*?\1|--[^\n]*|\/\*[\s\S]*?\*\/|[\s\S]/g;

const withoutComments = (sql: string) =>
  sql.replace(PIECE, (piece) => (/^(--|\/\*)/.test(piece) && piece.length > 1 ? " " : piece));

/** What is only quoted text says nothing about tables. Names in double quotes stay. */
const withoutText = (sql: string) => sql.replace(PIECE, (piece) => (piece.startsWith("'") ? "''" : piece));

/** Splits at a sign that is not inside brackets or quotes. */
function split(sql: string, sign: string) {
  const parts = [""];
  let depth = 0;
  for (const [piece] of sql.matchAll(PIECE)) {
    if (piece === "(") depth++;
    if (piece === ")") depth--;
    if (piece === sign && depth === 0) parts.push("");
    else parts[parts.length - 1] += piece;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Where the bracket closes that opened just before `from`. */
function closing(sql: string, from: number) {
  let depth = 1;
  let at = from;
  for (const [piece] of sql.slice(from).matchAll(PIECE)) {
    if (piece === "(") depth++;
    if (piece === ")" && --depth === 0) return at;
    at += piece.length;
  }
  return sql.length;
}
