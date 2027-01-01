/**
 * Board ids name what a board shows:
 *   "owner--name"             a repository
 *   "_folder--name-1a2b3c4d"  a folder on this computer. No GitHub owner can be called "_folder"
 *   "_shared--name-1a2b3c4d"  boards from a picture someone sent, without the code
 *   "owner--name~part"        the inside of one part
 *   "owner--name~part~piece"  the inside of a piece of that part, and so on
 */
const BOARD_ID = /^(?:_folder|_shared|[a-z0-9][a-z0-9-]*)--[a-z0-9._-]+(~[a-z][a-z0-9_]*)*$/;
const GITHUB_REPO =
  /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?([A-Za-z0-9][A-Za-z0-9-]*)\/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#].*)?$/;

export const isBoardId = (id: string) => BOARD_ID.test(id) && !id.includes("..");
export const rootId = (id: string) => id.split("~")[0];
export const isInside = (id: string) => id.includes("~");
/** The place inside a map of the main tables that shows all of them. */
export const ALL_TABLES = "all_tables";
export const insideId = (id: string, partId: string) => `${id}~${partId}`;

/** A backstop. Boards normally end sooner, at parts that say they have no inside worth drawing (`leaf`). */
const MAX_LEVELS = 8;
const levelOf = (id: string) => id.split("~").length;
export const canGoDeeper = (id: string) => levelOf(id) < MAX_LEVELS;

const FOLDER = "_folder--";
const SHARED = "_shared--";
const HASH_CHARS = 8;
export const isFolder = (id: string) => id.startsWith(FOLDER);
/** Came in a picture. There is no code, so nothing can be drawn, changed or asked. */
export const isShared = (id: string) => id.startsWith(SHARED);
/** The hash of its full path keeps two folders of the same name apart. */
export const folderId = (name: string, hash: string) => hashedId(FOLDER, name, hash);
/** The same with the hash of what is in it. */
export const sharedId = (name: string, hash: string) => hashedId(SHARED, name, hash);

function hashedId(start: string, name: string, hash: string) {
  const slug = slugOf(name) || start.slice(1, -2);
  return `${start}${slug}-${hash.slice(0, HASH_CHARS)}`;
}
export const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Ends in a hash, which is not for people. */
const hasHash = (id: string) => isFolder(id) || isShared(id);

/** "acme--shop" becomes "acme/shop". Anything that is not on GitHub is known by its name alone. */
export const repoOf = (id: string) => (hasHash(id) ? projectName(id) : rootId(id).replace("--", "/"));
/** The short name of a project, for people. */
export const projectName = (id: string) =>
  hasHash(id)
    ? rootId(id).slice(id.indexOf("--") + 2, -HASH_CHARS - 1)
    : rootId(id).slice(rootId(id).indexOf("--") + 2);

/** The board that contains this one, and the part it is the inside of. */
export function parentOf(id: string) {
  const cut = id.lastIndexOf("~");
  return cut < 0 ? null : { board: id.slice(0, cut), part: id.slice(cut + 1) };
}

/** Accepts "owner/name" or a GitHub link. */
export function parseRepo(input: string): string | null {
  const [, owner, name] = input.trim().match(GITHUB_REPO) ?? [];
  if (!owner || /^\.+$/.test(name)) return null;
  const id = `${owner}--${name}`.toLowerCase();
  return isBoardId(id) ? id : null;
}
