import { loadKey } from "../storage/api-key";
import { loadSettings } from "../storage/settings";

/** What Claude Code is started with: the login it has already, or the person's API key. */
export async function claudeEnvironment() {
  const { runOn } = await loadSettings();
  if (runOn === "login") return cleanEnvironment();
  const key = await loadKey();
  if (!key) throw new Error("There is no API key. Add one in Settings, or switch to your Claude account.");
  return withKey(key);
}

/** The person's own choice of who runs Claude for them, such as Amazon or Google, and how to sign in there. Also where Windows has its bash. */
const THEIRS = /^CLAUDE_CODE_(OAUTH_TOKEN$|USE_|SKIP_\w+_AUTH$|GIT_BASH_PATH$)/;

/** Drops variables of a Claude Code session this app may have been started from. */
export function cleanEnvironment() {
  const inherited = /^CLAUDE(CODE$|_CODE_|_AGENT_)/;
  return Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !inherited.test(key) || THEIRS.test(key)),
  );
}

/** Leaves out any other login, and any other address the key could be sent to. */
export function withKey(key: string): NodeJS.ProcessEnv {
  const rest = Object.entries(cleanEnvironment()).filter(
    ([name]) => !/^(ANTHROPIC|CLAUDE)_/i.test(name) || name === "CLAUDE_CODE_GIT_BASH_PATH",
  );
  return { ...Object.fromEntries(rest), ANTHROPIC_API_KEY: key };
}
