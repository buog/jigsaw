import { runGit } from "./git";
import { ignoredIn, isIgnored } from "./ignored";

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

export const mayHoldSecrets = (file: string) => PRIVATE.some((pattern) => pattern.test(file));
const git = (root: string, ...args: string[]) => runGit(["-C", root, "-c", "core.fsmonitor=false", ...args]);

/** Whether a file, given by its path inside `root`, must stay unread: it may hold secrets, or git ignores it. */
export async function isPrivate(root: string, file: string) {
  if (!file) return false;
  if (mayHoldSecrets(file)) return true;
  return git(root, "check-ignore", "-q", "--", file).then(
    () => true,
    // Git answers no with 1. Anything else means that it could not tell, such as in a folder without git.
    (e: { code?: unknown }) => e.code !== 1 && isIgnored(root, file),
  );
}

/** What else must stay out of searches. They follow .gitignore by themselves, but only in a folder with git. */
export const hiddenFromSearch = (root: string): Promise<string[]> =>
  git(root, "rev-parse", "--git-dir").then(
    () => [],
    () => ignoredIn(root, mayHoldSecrets),
  );
