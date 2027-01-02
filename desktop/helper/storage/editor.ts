import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { ON_WINDOWS } from "./windows";

const run = promisify(execFile);
/** Code editors that can open a file at a line, in the order to try them. */
const EDITORS = [
  { app: "Cursor.app", exe: "cursor/Cursor.exe", scheme: "cursor" },
  { app: "Visual Studio Code.app", exe: "Microsoft VS Code/Code.exe", scheme: "vscode" },
  { app: "Windsurf.app", exe: "Windsurf/Windsurf.exe", scheme: "windsurf" },
  { app: "Zed.app", exe: "Zed/Zed.exe", scheme: "zed" },
];

/** Where apps are, for everyone on this computer or for one person. */
const PLACES = ON_WINDOWS
  ? [
      path.join(process.env.LOCALAPPDATA ?? path.join(homedir(), "AppData/Local"), "Programs"),
      process.env.ProgramFiles ?? "C:/Program Files",
    ]
  : ["/Applications", path.join(homedir(), "Applications")];

/** Where an editor is on this computer, if it is. */
const findEditor = ({ app, exe }: (typeof EDITORS)[number]) =>
  PLACES.map((dir) => path.join(dir, ON_WINDOWS ? exe : app)).find(existsSync);

/** A path of Windows, such as C:\shop\main.ts, gets the slashes of a link. Its disk keeps the colon. */
export function editorLink(scheme: string, file: string, line: number) {
  const onDisk = /^[a-z]:\\/i.test(file);
  const names = (onDisk ? `/${file.replaceAll("\\", "/")}` : file).split("/");
  const safe = names.map((name, i) => (onDisk && i === 1 ? name : encodeURIComponent(name)));
  return `${scheme}://file${safe.join("/")}:${line}`;
}

/** What to start an editor of Windows with. Its links only work there once it has been opened by hand. */
export const editorArguments = (scheme: string, file: string, line: number) =>
  scheme === "zed" ? [editorLink(scheme, file, line)] : ["--goto", `${file}:${line}`];

/** Starts a program and does not wait until the person closes it. */
const startApp = (exe: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const app = spawn(exe, args, { detached: true, stdio: "ignore" });
    app.once("error", reject);
    app.once("spawn", () => {
      app.unref();
      resolve();
    });
  });

/** Opens a file in a code editor, or in the computer's text editor. Never runs it, whatever kind of file it is. */
export async function openInEditor(file: string, line: number) {
  const editor = EDITORS.find(findEditor);
  const exe = editor && findEditor(editor);
  if (ON_WINDOWS)
    await (editor && exe
      ? startApp(exe, editorArguments(editor.scheme, file, line))
      : startApp("notepad.exe", [file]));
  else if (editor) await openLink(editorLink(editor.scheme, file, line));
  else await run("open", ["-t", file]);
}

/** On Windows this hands over the link itself, where a command line would give some of its characters a meaning. */
const openLink = (url: string) =>
  ON_WINDOWS ? run("rundll32.exe", ["url.dll,FileProtocolHandler", url]) : run("open", [url]);

/** Opens a page in the person's browser. */
export const openPage = openLink;

/** The address of a page, if it is one on the web. Anything else could open a file or start a program. */
export function webPage(url: string) {
  const page = URL.canParse(url) ? new URL(url) : null;
  if (!page || !["https:", "http:"].includes(page.protocol)) throw new Error("This link cannot be opened.");
  return page.href;
}
