import { execFile, type ExecFileOptions } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ON_WINDOWS } from "./windows";

const run = promisify(execFile);
const APPLE_GIT = "/usr/bin/git";
const NO_GIT = ON_WINDOWS
  ? "This computer does not have git yet. Install it from git-scm.com, then try again."
  : "This Mac does not have git yet. If macOS offers to install it, accept, then try again.";

/**
 * Runs git, if this computer has it. Without it, Apple's stand-in would open a window offering to install it, and Jigsaw
 * looks at the code far too often for that.
 */
export async function runGit(args: string[], options: ExecFileOptions & { encoding?: BufferEncoding } = {}) {
  if (!(await hasGit())) throw new Error(NO_GIT);
  // Without this, Windows has no room for long paths.
  const long = ON_WINDOWS ? ["-c", "core.longpaths=true"] : [];
  return run("git", [...long, ...args], {
    windowsHide: true,
    ...options,
    encoding: options.encoding ?? "utf8",
  });
}

/** For what a person asked for and cannot be done without git. Here the offer to install it is welcome. */
export async function needGit() {
  if (await hasGit()) return;
  try {
    await run("git", ["--version"]);
  } catch {
    // It only had to make the offer.
  }
  throw new Error(NO_GIT);
}

let found = false;
async function hasGit() {
  // Only a yes is kept, since git may be installed while the app is open.
  return (found ||= await lookForGit());
}

async function lookForGit() {
  const first = (process.env.PATH ?? "")
    .split(path.delimiter)
    .map((dir) => path.join(dir, ON_WINDOWS ? "git.exe" : "git"))
    .find(existsSync);
  if (first !== APPLE_GIT || process.platform !== "darwin") return !!first;
  return run("xcode-select", ["-p"]).then(
    () => true,
    () => false,
  );
}
