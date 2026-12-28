import type { Board, BoardSpec, Found, Part } from "../../shared/board";
import { kindOfStore } from "../../shared/databases";
import { engineOf } from "./sql-engine";
import { typeOf } from "../../shared/basics";
import { findNamed, schemasOf, type Schema } from "./schemas";
import { shortName } from "./sql-tables";
import { mapTables, type TableMap } from "./table-map";

/** A queue is often a table too. */
const mayHaveTables = (part: Part) =>
  (part.kind === "store" || part.kind === "queue") && part.rows.length > 0;

/**
 * The map of the tables behind a part, or null if the code defines none of what it holds in SQL. It shows the tables
 * the part names, or that the views it names read, and the ones those point at. The database of a whole repository
 * can show the rest too.
 */
export async function tableMapOf(
  root: string,
  outer: Board,
  part: Part,
  ofRepository: boolean,
): Promise<TableMap | null> {
  if (!mayHaveTables(part)) return null;
  const behind = ({ tables, views }: Schema, label: string) => {
    const table = findNamed(tables, label);
    return table ? [table.name] : (findNamed(views, label)?.tables ?? []);
  };
  const matches = (schema: Schema) => part.rows.filter((row) => behind(schema, row.label).length).length;
  const schema = (await schemasOf(root)).toSorted((a, b) => matches(b) - matches(a))[0];
  if (!schema || !matches(schema)) return null;

  const uses = new Map<string, string>();
  for (const { label, what = "" } of part.rows)
    // What a view is for says most about the main table it reads.
    behind(schema, label).forEach((table, i) => uses.set(table, uses.get(table) || (i ? "" : what)));
  return mapTables(schema.tables, {
    outer,
    name: part.name,
    what: part.what,
    type: kindOfStore(typeOf(part), engineOf(schema.files.map((file) => file.text))),
    folder: schema.folder,
    uses,
    rows: part.rows.map((row) => row.label).filter((label) => behind(schema, label).length),
    whole: ofRepository && part.kind === "store",
    proofOf: (table) => whereMade(schema, table),
  });
}

/** Rows of a database that name none of its tables or views, if the code makes most of the others in SQL. */
export async function rowsThatAreNoTables(
  root: string,
  part: Pick<BoardSpec["parts"][number], "kind" | "rows">,
) {
  if (part.kind !== "store" || !part.rows.length) return [];
  const labels = part.rows.map((row) => row.label);
  // "Run steps" is meant to be run_steps.
  const loose = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const meant = (all: { name: string }[]) => {
    const names = new Set(all.flatMap(({ name }) => [loose(name), loose(shortName(name))]));
    return labels.filter((label) => names.has(loose(label))).length;
  };
  const all = (await schemasOf(root)).map(({ tables, views }) => [...tables, ...views]);
  const best = all.toSorted((a, b) => meant(b) - meant(a))[0] ?? [];
  if (meant(best) * 2 < labels.length) return [];
  return labels.filter((label) => !findNamed(best, label));
}

/** The line that creates a table. A table that was renamed has none. */
function whereMade({ files }: Schema, table: string): Found[] {
  const name = shortName(table).replace(/[^\w]/g, String.raw`\$&`);
  const create = new RegExp(
    String.raw`^[ \t]*create\s+(?:unlogged\s+)?table\s[^\n(]*\b${name}"?\s*(?:\(|$)`,
    "im",
  );
  for (const { path: file, text } of files) {
    const found = create.exec(text);
    if (found) return [{ file, quote: found[0].trim(), line: text.slice(0, found.index).split("\n").length }];
  }
  return [];
}
