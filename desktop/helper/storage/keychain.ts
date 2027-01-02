import { execFile, spawn } from "node:child_process";
import { DATA } from "./paths";
import { ON_WINDOWS } from "./windows";

/** Keeps one secret where the computer keeps passwords, never in a file of ours. */
type Keychain = {
  name: string;
  load(): Promise<string | null>;
  save(secret: string): Promise<void>;
  remove(): Promise<void>;
};

const SERVICE = "Jigsaw API key";
/** Each data folder has its own. */
const ENTRY = ["-s", SERVICE, "-a", DATA];

const mac: Keychain = {
  name: "your Keychain",
  load: () =>
    new Promise((resolve) =>
      execFile("/usr/bin/security", ["find-generic-password", ...ENTRY, "-w"], (error, out) =>
        resolve(error ? null : out.trim() || null),
      ),
    ),
  save: (secret) => security(["add-generic-password", "-U", ...ENTRY, "-w", secret]),
  remove: () => security(["delete-generic-password", ...ENTRY]),
};

/** Given as typed input, since other programs can see what a command is started with. */
function security(words: string[]) {
  return new Promise<void>((resolve, reject) => {
    const run = spawn("/usr/bin/security", ["-i"], { stdio: ["pipe", "ignore", "ignore"] });
    run.on("error", reject);
    run.on("close", () => resolve());
    run.stdin.end(`${words.map((word) => `"${word.replace(/["\\]/g, "\\$&")}"`).join(" ")}\n`);
  });
}

/** The part of Bun that reaches the Credential Manager of Windows. */
type Secrets = {
  get(entry: { service: string; name: string }): Promise<string | null>;
  set(entry: { service: string; name: string; value: string }): Promise<void>;
  delete(entry: { service: string; name: string }): Promise<boolean>;
};
const secrets = () => (globalThis as unknown as { Bun: { secrets: Secrets } }).Bun.secrets;
const WINDOWS_ENTRY = { service: SERVICE, name: DATA };

const windows: Keychain = {
  name: "the Windows Credential Manager",
  load: async () => {
    try {
      return await secrets().get(WINDOWS_ENTRY);
    } catch {
      return null;
    }
  },
  save: (secret) => secrets().set({ ...WINDOWS_ENTRY, value: secret }),
  remove: async () => void (await secrets().delete(WINDOWS_ENTRY)),
};

export const keychain = ON_WINDOWS ? windows : mac;
