import { spawn, type ChildProcess } from "node:child_process";
import type { Setup } from "../../shared/settings";
import { loadKey } from "../storage/api-key";
import { loadSettings } from "../storage/settings";
import { cleanEnvironment } from "./access";
import { findAccount } from "./account";
import { endTree, ON_WINDOWS } from "../storage/windows";
import { findClaude, isInstalled } from "./session";

/** Anthropic's own installer, as its setup page gives it. */
const INSTALL: [string, string[]] = ON_WINDOWS
  ? [
      "powershell.exe",
      [
        ...["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command"],
        "$ErrorActionPreference = 'Stop'; irm https://claude.ai/install.ps1 | iex",
      ],
    ]
  : ["/bin/bash", ["-c", "set -o pipefail; curl -fsSL https://claude.ai/install.sh | bash"]];
const TIME_LIMIT_MS = 15 * 60_000;

/** What is still missing before Claude can draw. */
export async function checkSetup(): Promise<Setup> {
  // Claude Code can be found just before its installer is done with it.
  const installed = !installs && isInstalled();
  const installing = installs > 0;
  const { runOn } = await loadSettings();
  if (runOn === "key") return { installed, signedIn: !!(await loadKey()), installing };
  // An older Claude Code cannot say, so it gets the benefit of the doubt.
  return { installed, signedIn: installed && ((await findAccount())?.signedIn ?? true), installing };
}

let running: ChildProcess | undefined;
/** Installs that have not ended. Two for a moment, when one is started over. */
let installs = 0;

/** Asking again starts over, in case the download got stuck. */
export async function installClaude() {
  installs++;
  const { worked } = await run(...INSTALL).finally(() => installs--);
  // If another is going on, this one was started over.
  if (!worked || installs || !isInstalled())
    throw new Error("Could not get Claude. Check your internet connection, then try again.");
}

/** Claude Code opens the browser and waits there for the person. Asking again starts over. */
export async function signIn() {
  const { worked, errors } = await run(findClaude(), ["auth", "login"]);
  // It can stumble over something after the person was signed in.
  if (worked || (await findAccount())?.signedIn) return;
  throw new Error(whyNot(errors));
}

/** Why signing in failed, in the words of Claude Code if it gave any. */
export function whyNot(errors: string) {
  const reason = errors.trim().split("\n").at(-1)?.trim();
  return reason
    ? `Sign-in did not finish. Claude Code says: ${reason}`
    : "Sign-in did not finish. Try again.";
}

export function stopSetup() {
  const pid = running?.pid;
  running = undefined;
  if (pid) endAll(pid);
}

/** Ends a program with those it started, as an installer starts programs of its own. */
function endAll(pid: number) {
  if (ON_WINDOWS) return endTree(pid);
  try {
    process.kill(-pid);
  } catch {
    // It has already ended.
  }
}

/** Runs one thing at a time. One that was replaced by the next has not failed. */
function run(command: string, args: string[]) {
  stopSetup();
  const child = spawn(command, args, {
    env: cleanEnvironment(),
    stdio: ["ignore", "ignore", "pipe"],
    // A group of its own. On Windows that would open a window instead.
    detached: !ON_WINDOWS,
    windowsHide: true,
  });
  let errors = "";
  child.stderr.on("data", (text) => (errors = (errors + text).slice(-2000)));
  running = child;
  const timer = setTimeout(() => running === child && child.pid && endAll(child.pid), TIME_LIMIT_MS);
  return new Promise<{ worked: boolean; errors: string }>((resolve) => {
    const end = (worked: boolean) => {
      clearTimeout(timer);
      resolve({ worked: worked || running !== child, errors });
      if (running === child) running = undefined;
    };
    child.on("error", () => end(false));
    child.on("close", (code) => end(code === 0));
  });
}
