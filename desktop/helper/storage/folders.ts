import { createHash } from "node:crypto";
import { mkdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { folderId, isFolder, isShared, rootId } from "../../shared/board-id";
import { runGit } from "./git";
import { FOLDERS_DIR, folderFile, repoDir } from "./paths";

/** Remembers a folder on this computer as a project, and returns its id. The same folder always gets the same id. */
export async function addFolder(chosen: string) {
  const folder = await realpath(chosen).catch(() => null);
  if (!folder || !(await stat(folder)).isDirectory()) throw new Error("That folder cannot be opened.");
  const home = await realpath(homedir());
  // The last is a whole disk.
  if (home === folder || home.startsWith(path.join(folder, path.sep)) || path.dirname(folder) === folder)
    throw new Error("Choose the folder of one project, not everything on this computer.");
  const id = folderId(path.basename(folder), createHash("sha256").update(folder).digest("hex"));
  await mkdir(FOLDERS_DIR, { recursive: true });
  await writeFile(folderFile(id), folder);
  return id;
}

/** Where a project's folder is, or null for a repository from GitHub. */
export async function folderOf(id: string) {
  return isFolder(id) ? readFile(folderFile(id), "utf8").catch(() => null) : null;
}

/** Forgets where the folder is. The folder itself is never touched. */
export const forgetFolder = (id: string) => rm(folderFile(id), { force: true });

/** Where the code of a board is: a downloaded copy, or the person's own folder. */
export async function codeRoot(id: string) {
  if (isShared(id)) throw new Error("This board came in a picture, so its code is not here.");
  if (!isFolder(id)) return repoDir(id);
  const folder = await folderOf(rootId(id));
  const real = folder && (await realpath(folder).catch(() => null));
  if (!real) throw new Error(`The folder ${folder ?? "of this project"} is no longer there.`);
  return real;
}

/** The commit a folder is on, or nothing if it is not a git repository. */
export const commitOf = (root: string) =>
  runGit(["-C", root, "rev-parse", "HEAD"]).then(
    ({ stdout }) => stdout.trim(),
    () => "",
  );
