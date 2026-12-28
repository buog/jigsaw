import { spawn, type ChildProcess } from "node:child_process";
import type { Setup } from "../../shared/settings";
import { loadKey } from "../storage/api-key";
import { loadSettings } from "../storage/settings";
import { cleanEnvironment } from "./access";
import { findAccount } from "./account";
import { findClaude } from "./session";

const TIME_LIMIT_MS = 15 * 60_000;

/** Whether Claude can be used yet. */
export async function checkSetup(): Promise<Setup> {
  const { runOn } = await loadSettings();
  if (runOn === "key") return { signedIn: !!(await loadKey()) };
  return { signedIn: !!(await findAccount())?.signedIn };
}

let running: ChildProcess | undefined;

/** Claude Code opens the browser and waits there for the person. Asking again starts over. */
export async function signIn() {
  if (!(await run(findClaude(), ["auth", "login"]))) throw new Error("Sign-in did not finish. Try again.");
}

export function stopSetup() {
  const pid = running?.pid;
  running = undefined;
  if (!pid) return;
  try {
    // The whole group, with what it started itself.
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
