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
/** Where that installer gets it, with a list of how big it is. */
const RELEASES = "https://downloads.claude.ai/claude-code-releases";
const TIME_LIMIT_MS = 15 * 60_000;

/** What is still missing before Claude can draw. */
export async function checkSetup(): Promise<Setup> {
  // Claude Code can be found just before its installer is done with it.
  const installed = !installs && isInstalled();
  const arrived = installs ? await arrivedIn(DOWNLOADS, sizes) : undefined;
  const { runOn } = await loadSettings();
  if (runOn === "key") return { installed, signedIn: !!(await loadKey()), arrived };
  // An older Claude Code cannot say, so it gets the benefit of the doubt.
  return { installed, signedIn: installed && ((await findAccount())?.signedIn ?? true), arrived };
}

let running: ChildProcess | undefined;
/** Installs that have not ended. Two for a moment, when one is started over. */
let installs = 0;
/** How big Claude Code is, once known. */
let sizes: Sizes = { whole: 0, packed: 0 };

/** Asking again starts over, in case the download got stuck. */
export async function installClaude() {
  installs++;
  // Only for showing how far it is, so installing does not wait for it.
  void findSizes().then((found) => (sizes = found));
  const { worked } = await run("/bin/bash", ["-c", INSTALL]).finally(() => installs--);
  // If another is going on, this one was started over.
  if (!worked || installs || !isInstalled())
    throw new Error("Claude Code could not be installed. Check your internet connection, then try again.");
}

/** Claude Code opens the browser and waits there for the person. Asking again starts over. */
export async function signIn() {
  const { worked, errors } = await run(findClaude(), ["auth", "login"]);
  // It can stumble over something after the person was signed in.
  if (worked || (await findAccount())?.signedIn) return;
  throw new Error(whyNot(errors));
}

/** In bytes, or zero if it cannot be told. The installer gets the packed one on a Mac that can unpack it. */
type Sizes = { whole: number; packed: number };

async function findSizes(): Promise<Sizes> {
  const signal = AbortSignal.timeout(15_000);
  const get = (file: string) => fetch(`${RELEASES}/${file}`, { signal });
  try {
    const version = (await (await get("latest")).text()).trim();
    const sizeIn = async (list: string) => {
      const { platforms } = (await (await get(`${version}/${list}`)).json()) as {
        platforms?: Record<string, { size?: number }>;
      };
      return platforms?.["darwin-arm64"]?.size ?? 0;
    };
    const [whole, packed] = await Promise.all([
      sizeIn("manifest.json"),
      sizeIn("manifest.zst.json").catch(() => 0),
    ]);
    return { whole, packed };
  } catch {
    return { whole: 0, packed: 0 };
  }
}

/** How much of the download is in this folder, from 0 to 1, or null if that cannot be told. */
export async function arrivedIn(folder: string, { whole, packed }: Sizes) {
  const names = await readdir(folder).catch(() => []);
  const files = await Promise.all(
    names.map(async (name) => ({ name, info: await stat(path.join(folder, name)).catch(() => null) })),
  );
  // The newest, as an older one may be left from a download that was stopped. While it is unpacked, both are there.
  const newest = files.sort((a, b) => (b.info?.mtimeMs ?? 0) - (a.info?.mtimeMs ?? 0))[0];
  const file = files.find(({ name }) => name === `${newest?.name}.zst`) ?? newest;
  const total = file?.name.endsWith(".zst") ? packed : whole;
  return total ? Math.min((file?.info?.size ?? 0) / total, 1) : null;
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
  const child = spawn(command, args, {
    env: cleanEnvironment(),
    stdio: ["ignore", "ignore", "pipe"],
    detached: true,
  });
  let errors = "";
  child.stderr.on("data", (text) => (errors = (errors + text).slice(-2000)));
  running = child;
  const timer = setTimeout(() => running === child && process.kill(-child.pid!), TIME_LIMIT_MS);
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
