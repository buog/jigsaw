import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { move } from "./files";

let drafts = 0;
/** Written to one side first, so a crash never leaves half a file. Two at the same time each have their own. */
export async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  const draft = `${file}.${drafts++}.tmp`;
  await writeFile(draft, JSON.stringify(value, null, 1));
  await move(draft, file);
}

/** What the app saved here itself, or null if it is gone or damaged. */
export const readJson = <T>(file: string): Promise<T | null> =>
  readFile(file, "utf8")
    .then((text) => JSON.parse(text) as T)
    .catch(() => null);
