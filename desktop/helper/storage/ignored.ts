import ignore, { type Ignore } from "ignore";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** The .gitignore files that count for a folder, each with where it is. The deepest comes last and has the last word. */
type Rules = { at: string; rules: Ignore }[];

/** Whether .gitignore files leave a file out, for when git is not there to ask. */
export async function isIgnored(root: string, file: string) {
  const names = file.split(path.sep);
  let rules: Rules = [];
  for (let i = 0; i < names.length; i++) {
    rules = await withRulesOf(root, names.slice(0, i).join("/"), rules);
    const inner = names.slice(0, i + 1).join("/");
    // The last name may be a folder too.
    if (leavesOut(rules, `${inner}/`) || (i === names.length - 1 && leavesOut(rules, inner))) return true;
  }
  return false;
}

/** Everything that .gitignore files leave out. A folder that is left out stands for all that is in it. */
export async function ignoredIn(root: string, isSkipped: (file: string) => boolean): Promise<string[]> {
  const look = async (folder: string, above: Rules): Promise<string[]> => {
    const rules = await withRulesOf(root, folder, above);
    const entries = await readdir(path.join(root, folder), { withFileTypes: true }).catch(() => []);
    const found: string[] = [];
    for (const entry of entries) {
      const file = path.posix.join(folder, entry.name);
      if (isSkipped(file)) continue;
      if (leavesOut(rules, entry.isDirectory() ? `${file}/` : file)) found.push(file);
      else if (entry.isDirectory()) for (const inner of await look(file, rules)) found.push(inner);
    }
    return found;
  };
  return look("", []);
}

async function withRulesOf(root: string, folder: string, above: Rules): Promise<Rules> {
  const text = await readFile(path.join(root, folder, ".gitignore"), "utf8").catch(() => null);
  return text === null ? above : [...above, { at: folder && `${folder}/`, rules: ignore().add(text) }];
}

function leavesOut(all: Rules, file: string) {
  let out = false;
  for (const { at, rules } of all) {
    const { ignored, unignored } = rules.test(file.slice(at.length));
    if (ignored) out = true;
    if (unignored) out = false;
  }
  return out;
}
