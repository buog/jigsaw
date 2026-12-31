import { homedir } from "node:os";
import path from "node:path";

/** Where languages and their tools live in a home folder. Nothing in them is the person's own, but for the keys below. */
const TOOLS = [
  ...[".nvm", ".fnm", ".volta", ".bun", ".deno", ".asdf", ".pyenv", ".rbenv", ".rvm", ".sdkman", ".goenv"],
  ...[".cargo", ".rustup", "go/pkg", "go/bin", ".m2/repository", ".gradle/caches", ".gradle/wrapper"],
  ...[".local/bin", ".local/share/mise", ".local/share/uv", ".local/share/fnm", ".local/share/pnpm"],
  ...["Library/pnpm", ".gem", ".swiftly", ".dotnet"],
];
const KEYS = [
  ...[".cargo/credentials", ".cargo/credentials.toml", ".gem/credentials", ".rvm/user"],
  ...[".gradle/caches/secrets"],
];

/** What a program may look up on the Mac. Without the rest it cannot reach the keychain, or have another app do things. */
const SERVICES = [
  "com.apple.system.notification_center",
  "com.apple.system.opendirectoryd.libinfo",
  "com.apple.system.opendirectoryd.membership",
  "com.apple.system.logger",
  "com.apple.logd",
  "com.apple.bsd.dirhelper",
  "com.apple.FSEvents",
];

const quoted = (text: string) => `"${text.replace(/["\\]/g, "\\$&")}"`;
const under = (dirs: string[]) => dirs.map((dir) => `(subpath ${quoted(dir)})`).join(" ");

type Room = {
  /** The only place it can write to. A real path, without links in it. */
  dir: string;
  /** Other places it may read, such as the packages of the project. */
  readable: string[];
  /** Where programs are looked for. */
  bins: string[];
};

/**
 * Rules for the sandbox of macOS. What runs in it has no network, writes only to its own folder, and reads nothing of
 * the person's but the tools it needs. A later rule wins over an earlier one.
 * What other programs were started with, which can hold keys, stays readable: macOS does not ask the sandbox about that.
 */
export function sandboxRules({ dir, readable, bins }: Room, home = homedir()) {
  const inHome = bins.filter((bin) => bin.startsWith(`${home}/`));
  return [
    "(version 1)",
    "(allow default)",
    "(deny network*)",
    "(deny appleevent-send)",
    "(deny job-creation)",
    "(deny signal (target others))",
    "(allow signal (target same-sandbox))",
    "(deny mach-lookup)",
    `(allow mach-lookup ${SERVICES.map((name) => `(global-name ${quoted(name)})`).join(" ")})`,
    "(deny file-write*)",
    `(allow file-write* ${under([dir])} (literal "/dev/null") (literal "/dev/zero") (literal "/dev/tty") (literal "/dev/dtracehelper"))`,
    `(deny file-read-data ${under([home, "/Users", "/Volumes", "/private/tmp", "/private/var/tmp", "/private/var/folders"])})`,
    `(allow file-read-data ${under([...TOOLS.map((tool) => path.join(home, tool)), ...inHome, ...readable, dir])})`,
    `(deny file-read-data ${under(KEYS.map((key) => path.join(home, key)))})`,
    // Programs of the same run may talk to each other.
    `(allow network* (local unix-socket (subpath ${quoted(dir)})) (remote unix-socket (subpath ${quoted(dir)})))`,
  ].join("\n");
}
