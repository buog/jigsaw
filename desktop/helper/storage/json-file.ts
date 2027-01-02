import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

let drafts = 0;
/** How long to wait before each new try, when Windows keeps a file closed while another program looks at it. */
const TRY_AGAIN_MS = [10, 50, 200, 500];

/** Written to one side first, so a crash never leaves half a file. Two at the same time each have their own. */
export async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  const draft = `${file}.${drafts++}.tmp`;
  await writeFile(draft, JSON.stringify(value, null, 1));
  await replace(draft, file);
}

async function replace(draft: string, file: string) {
  for (const wait of TRY_AGAIN_MS) {
    try {
      return await rename(draft, file);
    } catch (e) {
      if (!["EPERM", "EACCES", "EBUSY"].includes((e as NodeJS.ErrnoException).code ?? "")) throw e;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  await rename(draft, file).catch(async (e) => {
    await rm(draft, { force: true });
    throw e;
  });
}

/** What the app saved here itself, or null if it is gone or damaged. */
export const readJson = <T>(file: string): Promise<T | null> =>
  readFile(file, "utf8")
    .then((text) => JSON.parse(text) as T)
    .catch(() => null);
