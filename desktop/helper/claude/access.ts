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

/** Drops variables of a Claude Code session this app may have been started from. */
export function cleanEnvironment() {
  const inherited = /^CLAUDE(CODE$|_CODE_|_AGENT_)/;
  return Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !inherited.test(key) || key === "CLAUDE_CODE_OAUTH_TOKEN"),
  );
}

/** Leaves out any other login, and any other address the key could be sent to. */
export function withKey(key: string): NodeJS.ProcessEnv {
  const rest = Object.entries(cleanEnvironment()).filter(([name]) => !/^(ANTHROPIC|CLAUDE)_/.test(name));
  return { ...Object.fromEntries(rest), ANTHROPIC_API_KEY: key };
}
