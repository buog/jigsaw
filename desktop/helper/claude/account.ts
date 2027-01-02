import { execFile } from "node:child_process";
import type { Account } from "../../shared/settings";
import { cleanEnvironment } from "./access";
import { findClaude } from "./session";

const TIME_LIMIT_MS = 15_000;

/** Asks Claude Code who is signed in. Null if it cannot say, as older versions cannot. */
export function findAccount(): Promise<Account | null> {
  const options = { env: cleanEnvironment(), timeout: TIME_LIMIT_MS, windowsHide: true };
  return new Promise((resolve) =>
    // Being signed out counts as an error, but is still told as JSON.
    execFile(findClaude(), ["auth", "status", "--json"], options, (_, out) => resolve(readAccount(out))),
  );
}

export function readAccount(json: string): Account | null {
  try {
    const { loggedIn, email, orgName, authMethod, apiProvider } = JSON.parse(json) as Record<string, unknown>;
    if (typeof loggedIn !== "boolean") return null;
    if (!loggedIn) return { signedIn: false, name: "" };
    const elsewhere = apiProvider !== "firstParty" && apiProvider;
    const names = [email, orgName !== email && orgName].filter(Boolean);
    return { signedIn: true, name: names.join(", ") || String(elsewhere || authMethod || "Signed in") };
  } catch {
    return null;
  }
}
