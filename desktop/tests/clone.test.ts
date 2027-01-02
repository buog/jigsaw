import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Windows cannot run a script in place of a program.
const onUnix = it.skipIf(process.platform === "win32");

const SHA = "a".repeat(40);
const SIGNED_OUT = 'echo "To get started with GitHub CLI, please run:  gh auth login" >&2; exit 4';
const EXPIRED = 'echo "HTTP 401: Bad credentials (https://api.github.com/graphql)" >&2; exit 1';
const NO_LOGIN = `echo "fatal: could not read Username for 'https://github.com': terminal prompts disabled" >&2; exit 128`;
/** Like git, it wants an empty folder to clone into. */
const GIT = `case "$*" in
  clone*) for dir; do :; done; /bin/mkdir "$dir" && echo code > "$dir/main.ts";;
  *) echo ${SHA};;
esac`;

let base: string;
let dir: string;
beforeEach(async () => {
  vi.resetModules();
  base = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-clone-")));
  dir = path.join(base, "data/repos/shop");
  await mkdir(path.join(base, "bin"));
  // Only what a test makes is there, never the real gh and its login.
  vi.stubEnv("PATH", path.join(base, "bin"));
  vi.stubEnv("BOARD_DATA", path.join(base, "data"));
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

/** Stands in for a program, and notes that it ran. */
async function make(name: string, script: string) {
  const file = path.join(base, "bin", name);
  await writeFile(file, `#!/bin/sh\necho "${name} $1" >> "${base}/log"\n${script}\n`);
  await chmod(file, 0o755);
}
const ran = async () => (await readFile(path.join(base, "log"), "utf8")).trim().split("\n");
const clone = async (repo = "acme/shop") => (await import("../helper/storage/repository")).clone(repo, dir);

onUnix.each([
  ["is not signed in", SIGNED_OUT],
  ["has an expired login", EXPIRED],
  ["left files behind", `/bin/mkdir -p "$4"; echo half > "$4/half.ts"; ${SIGNED_OUT}`],
  ["is not installed", null],
])("opens a public repository when gh %s", async (_, gh) => {
  if (gh) await make("gh", gh);
  await make("git", GIT);
  expect(await clone()).toBe(SHA);
  expect(await readFile(path.join(dir, "main.ts"), "utf8")).toBe("code\n");
  await expect(readFile(path.join(dir, "half.ts"))).rejects.toThrow("ENOENT");
});
onUnix("says how to open a private repository when gh is not signed in", async () => {
  await make("gh", SIGNED_OUT);
  await make("git", NO_LOGIN);
  await expect(clone()).rejects.toThrow(/public repository called acme\/shop.*private.*gh auth login/);
});
onUnix("does not try again without the login when gh is signed in", async () => {
  await make("gh", 'echo "GraphQL: Could not resolve to a Repository" >&2; exit 1');
  await make("git", GIT);
  await expect(clone()).rejects.toThrow("your GitHub login can see it");
  expect(await ran()).toEqual(["gh repo"]);
});
onUnix("does not take the name of a repository for a question about a login", async () => {
  const offline = `echo "Cloning into '/repos/acme/next-auth'...
fatal: unable to access 'https://github.com/acme/next-auth.git/': Could not resolve host: github.com" >&2; exit 128`;
  await make("gh", SIGNED_OUT);
  await make("git", offline);
  await expect(clone("acme/next-auth")).rejects.toThrow("Check your connection");
});
onUnix("still says when GitHub refuses the login", async () => {
  await make("gh", `echo "fatal: Authentication failed for 'https://github.com/acme/shop.git/'" >&2; exit 1`);
  await make("git", GIT);
  await expect(clone()).rejects.toThrow("GitHub asked for a login");
});
onUnix("finds the newest commit when gh is not signed in", async () => {
  await make("gh", SIGNED_OUT);
  await make("git", `echo "${SHA}\tHEAD"`);
  const { latestCommit } = await import("../helper/storage/commits");
  expect(await latestCommit("acme/shop")).toBe(SHA);
  expect(await ran()).toEqual(["gh api", "git ls-remote"]);
});
