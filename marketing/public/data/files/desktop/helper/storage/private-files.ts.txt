import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/** Patterns, as in .gitignore, for files that hold secrets, or that are not the project's own code. */
export const PRIVATE_FILES = [
  "**/.env",
  "**/.env.*",
  "**/*.pem",
  "**/*.key",
  "**/*.p12",
  "**/*.pfx",
  "**/*.keystore",
  "**/id_rsa*",
  "**/id_ed25519*",
  "**/.npmrc",
  "**/.netrc",
  "**/.pypirc",
  "**/.aws/**",
  "**/.ssh/**",
  "**/credentials.json",
  "**/secrets.json",
  "**/*.tfstate*",
  "**/.git/**",
  "**/node_modules/**",
];

const asRegExp = (glob: string) =>
  new RegExp(
    `^${glob
      .replace(/[.+^${}()|[\]\\]/g, "\\$&")
      .replace(/\*\*\//g, "\0")
      .replace(/\/\*\*$/, "\x01")
      .replace(/\*/g, "[^/]*")
      .replace(/\0/g, "(.*/)?")
      .replace("\x01", "(/.*)?")}$`,
    "i",
  );
const PRIVATE = PRIVATE_FILES.map(asRegExp);

/** Whether a file, given by its path inside `root`, must stay unread: it may hold secrets, or git ignores it. */
export async function isPrivate(root: string, file: string) {
  if (!file) return false;
  if (PRIVATE.some((pattern) => pattern.test(file))) return true;
  return run("git", ["-C", root, "-c", "core.fsmonitor=false", "check-ignore", "-q", "--", file]).then(
    () => true,
    () => false,
  );
}
