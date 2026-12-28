import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { defaults, readSettings, type Settings } from "../../shared/settings";
import { SETTINGS_FILE } from "./paths";

const saved = async () =>
  readSettings(
    await readFile(SETTINGS_FILE, "utf8")
      .then(JSON.parse)
      .catch(() => null),
  );

/** What the person chose, and the defaults for the rest. */
export const loadSettings = async (): Promise<Settings> => ({
  ...defaults(process.env.BOARD_MODEL || undefined),
  ...(await saved()),
});

let last: Promise<unknown> = Promise.resolve();

/** Keeps only what was chosen, so better defaults reach people later. One at a time, so no change is lost. */
export function saveSettings(change: Partial<Settings>): Promise<Settings> {
  const done = last.then(async () => {
    const next = { ...(await saved()), ...readSettings(change) };
    await mkdir(path.dirname(SETTINGS_FILE), { recursive: true });
    await writeFile(`${SETTINGS_FILE}.tmp`, JSON.stringify(next, null, 1));
    await rename(`${SETTINGS_FILE}.tmp`, SETTINGS_FILE);
    return loadSettings();
  });
  last = done.catch(() => {});
  return done;
}
