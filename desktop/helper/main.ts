import { homedir } from "node:os";
import { delimiter } from "node:path";
import { createInterface } from "node:readline";
import { errorMessage } from "../shared/errors";
import type { Command, Reply, Request } from "../shared/protocol";
import { isInstalled } from "./claude/session";
import { shellPath } from "./claude/shell-path";
import { handlers, stopEverything } from "./handlers";
import { ON_WINDOWS, usualPlaces } from "./storage/windows";

// Apps opened from Finder get a bare PATH, without gh or claude.
const places = ON_WINDOWS
  ? usualPlaces()
  : [`${homedir()}/.local/bin`, "/opt/homebrew/bin", "/usr/local/bin"];
process.env.PATH = [...places, process.env.PATH].join(delimiter);
// Asking the terminal takes a moment, so only when Claude Code is not in the usual places.
if (!ON_WINDOWS && !isInstalled())
  process.env.PATH = [process.env.PATH, await shellPath()].filter(Boolean).join(delimiter);

const send = (reply: Reply) => process.stdout.write(`${JSON.stringify(reply)}\n`);

async function respond({ id, command, input }: Request) {
  try {
    const handle = handlers[command] as (input: Request["input"], context: object) => Promise<unknown>;
    if (!handle) throw new Error(`Unknown command: ${command satisfies Command}`);
    send({ id, data: await handle(input, { id, emit: (event: never) => send({ id, event }) }) });
  } catch (e) {
    send({ id, error: errorMessage(e) });
  }
}

// One JSON object per line in, one per line out. When the app closes, input ends and so does this program.
const lines = createInterface({ input: process.stdin });
lines.on("line", (line) => {
  try {
    void respond(JSON.parse(line) as Request);
  } catch {
    // Not a message.
  }
});
lines.on("close", () => {
  stopEverything();
  process.exit(0);
});
