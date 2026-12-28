import { spawn, type ChildProcess } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import type { Setup } from "../../shared/settings";
import { loadKey } from "../storage/api-key";
import { loadSettings } from "../storage/settings";
import { cleanEnvironment } from "./access";
import { findAccount } from "./account";
import { findClaude, isInstalled } from "./session";

/** Anthropic's own installer, as its setup page gives it. */
const INSTALL = "set -o pipefail; curl -fsSL https://claude.ai/install.sh | bash";
/** Where that installer puts what it downloads. */
const DOWNLOADS = path.join(homedir(), ".claude/downloads");
const TIME_LIMIT_MS = 15 * 60_000;

/** What is still missing before Claude can draw. */
export async function checkSetup(): Promise<Setup> {
  // Claude Code can be found just before its installer is done with it.
  if (installs) return { installed: false, signedIn: false, downloaded: await bytesIn(DOWNLOADS) };
  const installed = isInstalled();
  const { runOn } = await loadSettings();
  if (runOn === "key") return { installed, signedIn: !!(await loadKey()) };
  // An older Claude Code cannot say, so it gets the benefit of the doubt.
  return { installed, signedIn: installed && ((await findAccount())?.signedIn ?? true) };
}

let running: ChildProcess | undefined;
/** Installs that have not ended. Two for a moment, when one is started over. */
let installs = 0;

/** Asking again starts over, in case the download got stuck. */
export async function installClaude() {
  installs++;
  const worked = await run("/bin/bash", ["-c", INSTALL]).finally(() => installs--);
  if (!worked || !isInstalled())
    throw new Error("Claude Code could not be installed. Check your internet connection, then try again.");
}

/** Claude Code opens the browser and waits there for the person. Asking again starts over. */
export async function signIn() {
  if (!(await run(findClaude(), ["auth", "login"]))) throw new Error("Sign-in did not finish. Try again.");
}

/** The size of the newest file in a folder, as an older one may be left from a download that was stopped. */
export async function bytesIn(folder: string) {
  const names = await readdir(folder).catch(() => []);
  const files = await Promise.all(names.map((name) => stat(path.join(folder, name)).catch(() => null)));
  const newest = files.filter((file) => file !== null).sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
  return newest?.size ?? 0;
}

export function stopSetup() {
  const pid = running?.pid;
  running = undefined;
  if (!pid) return;
  try {
    // The whole group, as an installer starts programs of its own.
    process.kill(-pid);
  } catch {
    // It has already ended.
  }
}

/** Runs one thing at a time. One that was replaced by the next has not failed. */
function run(command: string, args: string[]) {
  stopSetup();
  const child = spawn(command, args, { env: cleanEnvironment(), stdio: "ignore", detached: true });
  running = child;
  const timer = setTimeout(() => running === child && process.kill(-child.pid!), TIME_LIMIT_MS);
  return new Promise<boolean>((resolve) => {
    const end = (worked: boolean) => {
      clearTimeout(timer);
      resolve(worked || running !== child);
      if (running === child) running = undefined;
    };
    child.on("error", () => end(false));
    child.on("close", (code) => end(code === 0));
  });
}
