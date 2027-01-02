import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { lstat, mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { copyOne } from "./copies";
import { runGit } from "./git";
import { sandboxRules } from "./sandbox";
import { removeAll } from "./files";

/**
 * Runs a project's own commands, such as its tests, in a copy that is thrown away. So nothing they write can end up in
 * the person's folder or in a change.
 */

/** Whether there is a sandbox to run a stranger's code in. Only macOS has one, so elsewhere nothing of a project runs. */
export const CAN_RUN = process.platform === "darwin";

const run = promisify(execFile);
const TIME_LIMIT_MS = 5 * 60_000;
const MAX_LIST = 64_000_000;
const COPIED_AT_ONCE = 64;
/** The end says how it went. */
const MAX_SAID_CHARS = 20_000;

/** Folders that git ignores and a project still cannot run without. Whatever else is ignored stays out. */
const NEEDED = ["node_modules", ".venv", "venv", "vendor", ".bundle", "target", "_build", "deps"];

type Tried = { ok: boolean; said: string };
export type TryOut = {
  /** Runs a command on the code as it is now. */
  run(command: string, folder?: string): Promise<Tried>;
  /** Throws the copy away. */
  done(): Promise<void>;
};

/** `code` is what to run, which can be a copy with a change in it. `root` is the person's folder, which has the packages. */
export function tryOut(code: string, root: string, abort: AbortSignal): TryOut {
  let base: Promise<string> | undefined;
  let copied: string[] = [];
  // One at a time, as they share the copy.
  let last: Promise<unknown> = Promise.resolve();

  async function start() {
    const made = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-run-")));
    await Promise.all(["code", "home", "tmp", "bin"].map((name) => mkdir(path.join(made, name))));
    await quickGit(path.join(made, "bin"));
    return made;
  }

  async function bringUpToDate(dir: string, first: boolean) {
    const files = await filesOf(code);
    const now = new Set(files);
    await Promise.all(
      copied.filter((file) => !now.has(file)).map((file) => rm(path.join(dir, file), { force: true })),
    );
    for (let i = 0; i < files.length; i += COPIED_AT_ONCE)
      await Promise.all(files.slice(i, i + COPIED_AT_ONCE).map((file) => copyOne(code, dir, file)));
    copied = files;
    if (first) for (const needed of await neededIn(root)) await clone(root, dir, needed);
  }

  async function go(command: string, folder: string): Promise<Tried> {
    const first = !base;
    const room = await (base ??= start());
    const dir = path.join(room, "code");
    await bringUpToDate(dir, first);
    const cwd = path.resolve(dir, folder);
    if (cwd !== dir && !cwd.startsWith(`${dir}/`)) return { ok: false, said: "There is no such folder." };
    if (!(await lstat(cwd).catch(() => null))?.isDirectory())
      return { ok: false, said: "There is no such folder." };
    if (abort.aborted) return { ok: false, said: "Stopped." };
    if (!CAN_RUN) return { ok: false, said: "Nothing can be run on this computer." };
    return inSandbox(command, cwd, room, await realpath(root), abort);
  }

  return {
    run(command, folder = ".") {
      const mine = last.then(() => go(command, folder));
      last = mine.catch(() => {});
      return mine;
    },
    async done() {
      await last;
      if (base) await removeAll(await base);
    },
  };
}

const list = async (dir: string, ...args: string[]) =>
  String(
    (
      await runGit(["-C", dir, "-c", "core.fsmonitor=false", "ls-files", "-z", ...args], {
        maxBuffer: MAX_LIST,
      })
    ).stdout,
  )
    .split("\0")
    .filter(Boolean);
const filesOf = async (dir: string) => [...new Set(await list(dir, "-co", "--exclude-standard"))];
const neededIn = async (root: string) =>
  (await list(root, "-o", "-i", "--exclude-standard", "--directory"))
    .filter((dir) => dir.endsWith("/") && NEEDED.includes(path.basename(dir)))
    .map((dir) => dir.slice(0, -1));

/** Takes no extra room on a Mac, and keeps links as they are. So packages of the project itself are those in the copy. */
async function clone(root: string, dir: string, folder: string) {
  const to = path.join(dir, folder);
  await mkdir(path.dirname(to), { recursive: true });
  await run("/bin/cp", ["-cRp", path.join(root, folder), to], { maxBuffer: MAX_LIST });
}

/**
 * Apple's stand-in for git looks for the real one each time, and in the sandbox it cannot remember what it found. That
 * takes over a second, and tests may call git hundreds of times.
 */
async function quickGit(bin: string) {
  const tools = await run("/usr/bin/xcode-select", ["-p"]).catch(() => null);
  const git = tools && path.join(tools.stdout.trim(), "usr/bin/git");
  if (git && existsSync(git))
    await writeFile(path.join(bin, "git"), `#!/bin/sh\nexec '${git.replaceAll("'", "'\\''")}' "$@"\n`, {
      mode: 0o755,
    });
}

function inSandbox(command: string, cwd: string, room: string, root: string, abort: AbortSignal) {
  const bins = (process.env.PATH ?? "").split(path.delimiter).filter(Boolean);
  const rules = sandboxRules({ dir: room, readable: NEEDED.map((name) => path.join(root, name)), bins });
  return new Promise<Tried>((resolve) => {
    // A failure counts too when only the end of what it printed was asked for.
    const child = spawn(
      "/usr/bin/sandbox-exec",
      ["-p", rules, "/bin/bash", "-o", "pipefail", "-c", command],
      {
        cwd,
        env: environment(room, bins),
        stdio: ["ignore", "pipe", "pipe"],
        // A group of its own, to end everything it started too.
        detached: true,
      },
    );
    let said = "";
    let note = "";
    const add = (text: Buffer) => (said = (said + text).slice(-MAX_SAID_CHARS));
    child.stdout.on("data", add);
    child.stderr.on("data", add);
    const kill = () => {
      try {
        process.kill(-child.pid!, "SIGKILL");
      } catch {
        // It is over already.
      }
    };
    const stop = () => {
      note = "\n(stopped)";
      kill();
    };
    const timer = setTimeout(() => {
      note = `\n(stopped, as it took more than ${TIME_LIMIT_MS / 60_000} minutes)`;
      kill();
    }, TIME_LIMIT_MS);
    abort.addEventListener("abort", stop, { once: true });
    const end = (ok: boolean) => {
      clearTimeout(timer);
      abort.removeEventListener("abort", stop);
      resolve({ ok: ok && !note, said: said + note });
    };
    child.on("error", (e) => {
      said += String(e);
      end(false);
    });
    // What it left running would keep the output open.
    child.on("exit", kill);
    child.on("close", (code) => end(code === 0));
  });
}

/** Nothing of the person's own environment, which may hold keys. */
function environment(room: string, bins: string[]): NodeJS.ProcessEnv {
  const home = homedir();
  return {
    // One the person installed themselves comes first.
    PATH: [
      ...bins.filter((bin) => bin !== "/usr/bin" && bin !== "/bin"),
      path.join(room, "bin"),
      "/usr/bin",
      "/bin",
      "/usr/sbin",
      "/sbin",
    ].join(path.delimiter),
    HOME: path.join(room, "home"),
    TMPDIR: path.join(room, "tmp"),
    LANG: "en_US.UTF-8",
    // Test programs then end by themselves instead of waiting for the next change.
    CI: "1",
    NO_COLOR: "1",
    CARGO_HOME: path.join(home, ".cargo"),
    CARGO_NET_OFFLINE: "true",
    RUSTUP_HOME: path.join(home, ".rustup"),
    GOMODCACHE: path.join(home, "go/pkg/mod"),
    PYENV_ROOT: path.join(home, ".pyenv"),
    npm_config_offline: "true",
  };
}
