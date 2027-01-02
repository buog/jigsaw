import { execFile } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";

/** What is different on Windows. */
export const ON_WINDOWS = process.platform === "win32";

/** A file by its path inside `root`, with the slashes that git and boards use on every computer. */
export const nameIn = (root: string, full: string) => path.relative(root, full).split(path.sep).join("/");

/**
 * Whether Windows would take this path for another file than it seems: it drops dots and spaces at the end of a name,
 * and reads what follows a colon as a hidden part of the file. So ".env." could get past a rule about ".env".
 */
export const isDisguised = (file: string) =>
  file
    .replace(/^[a-z]:/i, "")
    .split(/[\\/]/)
    .some((name) => name.includes(":") || (/[. ]$/.test(name) && name !== "." && name !== ".."));

/** Where programs are when the PATH does not say so yet, such as git that was installed while the app is open. */
export const usualPlaces = (env = process.env, home = homedir()) => {
  const programs = env.ProgramFiles ?? "C:\\Program Files";
  const own = env.LOCALAPPDATA ?? path.win32.join(home, "AppData\\Local");
  return [
    path.win32.join(home, ".local\\bin"),
    path.win32.join(programs, "Git\\cmd"),
    path.win32.join(own, "Programs\\Git\\cmd"),
    path.win32.join(programs, "GitHub CLI"),
  ];
};

/** Ends a program and everything it started. */
export const endTree = (pid: number) =>
  void execFile("taskkill", ["/pid", String(pid), "/t", "/f"], { windowsHide: true }, () => {});
