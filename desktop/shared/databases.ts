/** A line of plain facts, such as Type: Postgres. */
export type Fact = { label: string; value: string };

const ENGINE =
  /\b(?:postgres\w*|mysql|mariadb|sqlite\d?|sql server|oracle|cockroach\w*|mongo\w*|redis|valkey|dynamodb|firestore|cassandra|clickhouse|duckdb|elasticsearch|opensearch)\b/i;
/** They run a database of some kind for others, so their name alone does not say which. */
const HOST = /\b(?:supabase|neon|planetscale|turso|rds|aurora|cloud sql|railway|render|heroku)\b/i;
const STORAGE = /\b(?:s3|bucket|blob)\b/i;
/** What any program has, such as JSON files, a folder on disk or a list in memory. */
const PLAIN =
  /\b(?:files?|folders?|director(?:y|ies)|repositor(?:y|ies)|clones?|memory|array|map|disk|machine)\b/i;
/** The products in "Folder on disk, or an S3 bucket": only the bucket. */
export const productsIn = (text: string) =>
  PLAIN.test(text)
    ? text
        .split(/,\s*(?:or\s+)?|\s+or\s+/)
        .filter((name) => ENGINE.test(name) || STORAGE.test(name) || !PLAIN.test(name))
        .map((name) => name.replace(/^an?\s+/i, ""))
        .join(", ")
    : text;
/** A path, a file, or a name such as `user_api_key` or `memory.trace`. */
const CODE_NAME = /\w\/\w|\w_\w|\b_\w|\b[a-z]\w*\.[a-z]\w*/;

/** Whether this names products, and nothing from the code. */
export const namesProducts = (text: string) => !!text.trim() && !CODE_NAME.test(text);

/** "main queue" and "memory schema" name one thing in a store, not the kind of store. */
const OWN_NAME = /(?<![\w-])[a-z][\w-]*\s+(?:queue|table|schema)s?\b/;

/** Whether what a drawing says of a store tells a newcomer what kind it is. */
export const saysWhatKind = (tech: string) =>
  !!tech.trim() && !CODE_NAME.test(tech) && !OWN_NAME.test(tech) && (ENGINE.test(tech) || !HOST.test(tech));

/** What kind of store this is, from what the drawing says, and from its SQL where that is not enough. */
export function kindOfStore(tech: string, engine?: string): string | undefined {
  if (saysWhatKind(tech) && (!engine || ENGINE.test(tech))) return tech;
  const host = HOST.exec(tech)?.[0];
  if (engine) return host ? `${engine} on ${host}` : engine;
  return ENGINE.exec(tech)?.[0] ?? host;
}
