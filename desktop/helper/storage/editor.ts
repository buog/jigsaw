import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
/** Code editors that can open a file at a line, in the order to try them. */
const EDITORS = [
  { app: "Cursor.app", scheme: "cursor" },
  { app: "Visual Studio Code.app", scheme: "vscode" },
  { app: "Windsurf.app", scheme: "windsurf" },
  { app: "Zed.app", scheme: "zed" },
];

const isInstalled = (app: string) =>
  ["/Applications", path.join(homedir(), "Applications")].some((dir) => existsSync(path.join(dir, app)));

export const editorLink = (scheme: string, file: string, line: number) =>
  `${scheme}://file${file.split("/").map(encodeURIComponent).join("/")}:${line}`;

/** Opens a file in a code editor, or in the Mac's text editor. Never runs it, whatever kind of file it is. */
export async function openInEditor(file: string, line: number) {
  const editor = EDITORS.find(({ app }) => isInstalled(app));
  await run("open", editor ? [editorLink(editor.scheme, file, line)] : ["-t", file]);
}

/** Opens a page in the person's browser. */
export const openPage = (url: string) => run("open", [url]);

/** The address of a page, if it is one on the web. Anything else could open a file or start a program. */
export function webPage(url: string) {
  const page = URL.canParse(url) ? new URL(url) : null;
  if (!page || !["https:", "http:"].includes(page.protocol)) throw new Error("This link cannot be opened.");
  return page.href;
}
