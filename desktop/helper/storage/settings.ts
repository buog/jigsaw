import { defaults, readSettings, type Settings } from "../../shared/settings";
import { readJson, writeJson } from "./json-file";
import { SETTINGS_FILE } from "./paths";

const saved = async () => readSettings(await readJson(SETTINGS_FILE));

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
    await writeJson(SETTINGS_FILE, next);
    return loadSettings();
  });
  last = done.catch(() => {});
  return done;
}
