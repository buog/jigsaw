import { homedir } from "node:os";
import path from "node:path";
import { rootId } from "../../shared/board-id";

export const DATA = process.env.BOARD_DATA ?? path.join(homedir(), ".jigsaw");

export const BOARDS_DIR = path.join(DATA, "boards");
export const REPOS_DIR = path.join(DATA, "repos");
export const SETTINGS_FILE = path.join(DATA, "settings.json");
export const FOLDERS_DIR = path.join(DATA, "folders");
/** The conversations about a project, one file each. */
export const chatsDir = (id: string) => path.join(DATA, "chats", rootId(id));
/** Copies of a project's code that Claude makes changes in, one for each change. */
export const copiesDir = (id: string) => path.join(DATA, "copies", rootId(id));
export const copyDir = (id: string, copy: string) => path.join(copiesDir(id), copy);
export const boardFile = (id: string) => path.join(BOARDS_DIR, `${id}.json`);
/** Boards of a project at earlier commits, a folder for each commit. */
export const versionsDir = (id: string) => path.join(DATA, "versions", rootId(id));
/** What Claude said about the changes of a project. */
export const explainedDir = (id: string) => path.join(DATA, "explained", rootId(id));
export const explainedFile = (id: string, sha: string) => path.join(explainedDir(id), id, `${sha}.json`);
/** The commits of a project, sorted into changes. */
export const groupsFile = (id: string) => path.join(explainedDir(id), "changes.json");
/** The downloaded copy of a GitHub repository. For the code of any project, use `codeRoot`. */
export const repoDir = (id: string) => path.join(REPOS_DIR, rootId(id));
/** Where a new copy waits until its board is drawn. No repository name can contain "~". */
export const newRepoDir = (id: string) => `${repoDir(id)}~new`;
/** The same for an update, which a redraw may replace at any time. */
export const updateRepoDir = (id: string) => `${repoDir(id)}~update`;
/** Says where a folder on this computer is. */
export const folderFile = (id: string) => path.join(FOLDERS_DIR, `${rootId(id)}.txt`);
