import { execFile, spawn } from "node:child_process";
import { DATA } from "./paths";

/** The key lives in the Mac's Keychain, never in a file of ours. Each data folder has its own. */
const ENTRY = ["-s", "Jigsaw API key", "-a", DATA];
const KEY = /^[\w-]{20,300}$/;

export const loadKey = () =>
  new Promise<string | null>((resolve) =>
    execFile("/usr/bin/security", ["find-generic-password", ...ENTRY, "-w"], (error, out) =>
      resolve(error ? null : out.trim() || null),
    ),
  );

/** Refuses a key that Anthropic does not accept, so a typo shows at once. */
export async function saveKey(text: string) {
  const key = text.trim();
  if (!KEY.test(key)) throw new Error("That does not look like an API key.");
  await tryKey(key);
  await security(["add-generic-password", "-U", ...ENTRY, "-w", key]);
  if ((await loadKey()) !== key) throw new Error("The key could not be saved in your Keychain.");
}

export async function removeKey() {
  await security(["delete-generic-password", ...ENTRY]);
  if (await loadKey()) throw new Error("The key could not be removed from your Keychain.");
}

/** Listing the models costs nothing. */
async function tryKey(key: string) {
  const reply = await fetch("https://api.anthropic.com/v1/models", {
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new Error("Anthropic could not be reached to check the key. Try again.");
  });
  if (reply.status === 401 || reply.status === 403) throw new Error("Anthropic does not accept this key.");
  if (!reply.ok) throw new Error("Anthropic could not check the key. Try again.");
}

/** Given as typed input, since other programs can see what a command is started with. */
function security(words: string[]) {
  return new Promise<void>((resolve, reject) => {
    const run = spawn("/usr/bin/security", ["-i"], { stdio: ["pipe", "ignore", "ignore"] });
    run.on("error", reject);
    run.on("close", () => resolve());
    run.stdin.end(`${words.map((word) => `"${word.replace(/["\\]/g, "\\$&")}"`).join(" ")}\n`);
  });
}
