import path from "node:path";
import type { BoardSpec } from "../../shared/board";
import { readInside } from "./repository";
import { findNamed, listFiles, schemasOf } from "./schemas";

const CODE = /\.(?:[cm]?[jt]sx?|py|rb|go|rs|java|kts?|php|cs|exs?|scala|swift|vue|svelte)$/;
const TEST =
  /(?:^|\/)(?:tests?|__tests__|specs?|evals?|fixtures)\/|[._-](?:test|spec)\.\w+$|(?:^|\/)test_[^/]*$/;
/** Quotes from this many folders side by side mean that the drawing covers all of what they are in. */
const FOLDERS_SIDE_BY_SIDE = 3;
const MAX_FILES = 1500;
const MAX_TABLES = 30;

/** `.from("runs")` and `.table("runs")`. */
const IN_CALL = /\b(?:from|table)\(\s*["'`]([\w.]+)["'`]/g;
const IN_SQL = /\b(?:FROM|JOIN|INTO|UPDATE)\s+["`]?([\w.]+)/g;
/** In small letters it could be plain English, or an import, so only a name such as `run_steps` counts. */
const IN_SMALL_SQL = /\b(?:from|join|into|update)\s+(\w+[_.][\w.]+)/g;

/** The names that code uses where a table goes. */
export const namesUsedIn = (code: string) =>
  new Set([IN_CALL, IN_SQL, IN_SMALL_SQL].flatMap((use) => [...code.matchAll(use)].map((match) => match[1])));

export type UnlistedTable = { table: string; file: string };

/**
 * Tables and views used by the code a drawing is about, but on none of its databases. The code beside what it quotes
 * counts too, so this only gives reason to look again.
 */
export async function unlistedTables(root: string, spec: BoardSpec): Promise<UnlistedTable[]> {
  const labels = spec.parts.flatMap((part) =>
    part.kind === "store" || part.kind === "queue" ? part.rows.map((row) => row.label) : [],
  );
  const listedIn = (all: { name: string }[]) => labels.flatMap((label) => findNamed(all, label) ?? []);
  const databases = (await schemasOf(root)).map(({ tables, views }) => ({
    all: [...tables, ...views],
    views,
  }));
  const database = databases.toSorted((a, b) => listedIn(b.all).length - listedIn(a.all).length)[0];
  const listed = database ? listedIn(database.all) : [];
  // Without a database on the board, there is nowhere to list them.
  if (!listed.length) return [];

  const known = new Set(listed.map((table) => table.name));
  for (const view of database.views)
    if (known.has(view.name)) view.tables.forEach((table) => known.add(table));
  const files = filesAround(quotedFiles(spec), await listFiles(root));
  const texts = await Promise.all(files.map((file) => readInside(root, file)));
  const found = files.flatMap((file, i) =>
    [...namesUsedIn(texts[i] ?? "")].flatMap((name) => {
      const table = findNamed(database.all, name)?.name;
      if (!table || known.has(table)) return [];
      known.add(table);
      return { table, file };
    }),
  );
  return found.slice(0, MAX_TABLES);
}

function quotedFiles({ parts, wires, flows }: BoardSpec) {
  const proofs = [
    ...parts.flatMap((part) => [...part.proof, ...[...part.rows, ...(part.how ?? [])].map((r) => r.proof)]),
    ...wires.map((wire) => wire.proof),
    ...flows.flatMap((flow) => flow.steps.map((step) => step.proof)),
  ];
  return [...new Set(proofs.flatMap((proof) => proof?.file.replace(/^\.?\//, "") ?? []))];
}

/** The quoted files first, then the rest of every folder that the quotes cover. */
export function filesAround(quoted: string[], all: string[]) {
  const folders = Map.groupBy(new Set(quoted.map((file) => path.dirname(file))), (dir) => path.dirname(dir));
  const covered = [...folders]
    .filter(([parent, inside]) => parent !== "." && inside.length >= FOLDERS_SIDE_BY_SIDE)
    .map(([parent]) => `${parent}/`);
  const beside = all.filter((file) => covered.some((folder) => file.startsWith(folder)));
  return [...new Set([...quoted, ...beside])]
    .filter((file) => CODE.test(file) && !TEST.test(file))
    .slice(0, MAX_FILES);
}
