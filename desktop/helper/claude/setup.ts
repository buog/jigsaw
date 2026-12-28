import { spawn, type ChildProcess } from "node:child_process";
import type { Setup } from "../../shared/settings";
import { loadKey } from "../storage/api-key";
import { loadSettings } from "../storage/settings";
import { cleanEnvironment } from "./access";
import { findAccount } from "./account";
import { findClaude, isInstalled } from "./session";

/** Anthropic's own installer, as its setup page gives it. */
const INSTALL = "set -o pipefail; curl -fsSL https://claude.ai/install.sh | bash";
const TIME_LIMIT_MS = 15 * 60_000;

/** What is still missing before Claude can draw. */
export async function checkSetup(): Promise<Setup> {
  const installed = isInstalled();
  const { runOn } = await loadSettings();
  if (runOn === "key") return { installed, signedIn: !!(await loadKey()) };
  // An older Claude Code cannot say, so it gets the benefit of the doubt.
  return { installed, signedIn: installed && ((await findAccount())?.signedIn ?? true) };
}

let running: ChildProcess | undefined;

export async function installClaude() {
  const worked = await run("/bin/bash", ["-c", INSTALL]);
  if (!worked || !isInstalled())
    throw new Error("Claude Code could not be installed. Check your internet connection, then try again.");
}

/** Claude Code opens the browser and waits there for the person. Asking again starts over. */
export async function signIn() {
  if (!(await run(findClaude(), ["auth", "login"]))) throw new Error("Sign-in did not finish. Try again.");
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
