import path from "node:path";
import type { Table } from "../../shared/tables";
import { runGit } from "./git";
import { readInside } from "./repository";
import { shortName, tablesIn, viewsIn } from "./sql-tables";

const MAX_LIST_BYTES = 10_000_000;
/** One look at a board asks several times. Changes in a person's own folder still show soon after. */
const KEEP_MS = 5000;

/** SQL files that run one after another, and the tables and views they leave. */
export type Schema = {
  /** Where the files are. */
  folder: string;
  files: { path: string; text: string }[];
  tables: Table[];
  views: { name: string; /** The tables it reads. */ tables: string[] }[];
};
const recent = new Map<string, { at: number; schemas: Promise<Schema[]> }>();

/** By its full name, or without its schema. */
export const findNamed = <T extends { name: string }>(all: T[], name: string) =>
  all.find((t) => t.name === name) ?? all.find((t) => shortName(t.name) === name);

export function schemasOf(root: string): Promise<Schema[]> {
  const known = recent.get(root);
  if (known && Date.now() - known.at < KEEP_MS) return known.schemas;
  const schemas = readSchemas(root);
  const look = { at: Date.now(), schemas };
  recent.set(root, look);
  // It holds the text of every SQL file, which can be a lot to keep in memory for nothing.
  setTimeout(() => recent.get(root) === look && recent.delete(root), KEEP_MS).unref();
  return schemas;
}

/** The largest first. That is the real one more often than tests, samples and tools. */
async function readSchemas(root: string): Promise<Schema[]> {
  const sets = Map.groupBy((await sqlFiles(root)).sort(), setOf);
  const schemas = await Promise.all(
    [...sets].map(async ([folder, paths]) => {
      const files = await Promise.all(
        paths.map(async (file) => ({ path: file, text: (await readInside(root, file)) ?? "" })),
      );
      const texts = files.map((file) => file.text);
      const tables = tablesIn(texts);
      const views = [...viewsIn(texts, tables)].map(([name, behind]) => ({ name, tables: behind }));
      return { folder: folder.replace(/\/$/, ""), files, tables, views };
    }),
  );
  return schemas.sort((a, b) => b.tables.length - a.tables.length);
}

/** Files that run one after another: everything under one migrations folder, or else in the same folder. */
const setOf = (file: string) => /^(?:.*\/)?migrations?\//.exec(file)?.[0] ?? path.dirname(file);

const sqlFiles = async (root: string) =>
  (await listFiles(root)).filter((file) => file.endsWith(".sql") && !/[._]down\.sql$/.test(file));

/** What git knows or could add, so nothing ignored. Without git, nothing. */
export const listFiles = (root: string): Promise<string[]> =>
  runGit(["-C", root, "-c", "core.fsmonitor=false", "ls-files", "-coz", "--exclude-standard"], {
    maxBuffer: MAX_LIST_BYTES,
  }).then(
    ({ stdout }) => [...new Set(stdout.split("\0"))].filter(Boolean),
    () => [],
  );
