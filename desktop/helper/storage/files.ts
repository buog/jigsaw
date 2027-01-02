import { rename, rm } from "node:fs/promises";

/** How long to wait before each new try, when Windows keeps a file closed while another program looks at it. */
const TRY_AGAIN_MS = [20, 100, 300, 1000];
const CLOSED = ["EPERM", "EACCES", "EBUSY", "ENOTEMPTY"];

async function patiently(work: () => Promise<void>) {
  for (const wait of process.platform === "win32" ? TRY_AGAIN_MS : []) {
    try {
      return await work();
    } catch (e) {
      if (!CLOSED.includes((e as NodeJS.ErrnoException).code ?? "")) throw e;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return work();
}

/** Moves a file or folder. A file that is there already is replaced. */
export const move = (from: string, to: string) => patiently(() => rename(from, to));

/** Deletes a folder with all that is in it, if it is there. */
export const removeAll = (dir: string) => patiently(() => rm(dir, { recursive: true, force: true }));
