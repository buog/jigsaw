import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

/** What one answer came down to, read from the record that Claude Code keeps. Both sides leave the same one. */
export type Measured = {
  /** All text the person got to see. */
  text: string;
  /** Only what came after the last look at the code: the answer itself. */
  answer: string;
  /** Names of the tools it called, in order. */
  tools: string[];
  /** Bash commands, to see what one side could look up that the other could not. */
  commands: string[];
  written: number;
  /** Tokens read for the first time, and tokens read again from the cache. */
  read: number;
  readAgain: number;
};

const PROJECTS = path.join(homedir(), ".claude/projects");

type Block = { type: string; text?: string; name?: string; input?: { command?: string } };
type Line = {
  type: string;
  timestamp?: string;
  isSidechain?: boolean;
  message?: { id: string; content: Block[] | string; usage?: Record<string, number> };
};

/** Tools that only do something on the board. Text around them belongs to the answer. */
const isWork = (tool: string) => !tool.startsWith("mcp__board__");

export async function measure(sessions: string[], since: number): Promise<Measured> {
  const all: Measured = { text: "", answer: "", tools: [], commands: [], written: 0, read: 0, readAgain: 0 };
  for (const session of sessions) {
    const usage = new Map<string, Record<string, number>>();
    const texts: { text: string; at: number }[] = [];
    let lastWork = -1;
    for (const line of await linesOf(session)) {
      if (line.type !== "assistant" || !line.message || Date.parse(line.timestamp ?? "") < since) continue;
      const { id, content, usage: used } = line.message;
      // Each block of a message has a line of its own, and the last one has the final count.
      if (used) usage.set(id, used);
      if (line.isSidechain || typeof content === "string") continue;
      for (const block of content) {
        if (block.type === "text" && block.text) texts.push({ text: block.text, at: all.tools.length });
        if (block.type !== "tool_use" || !block.name) continue;
        if (isWork(block.name)) lastWork = all.tools.length;
        all.tools.push(block.name);
        if (block.input?.command) all.commands.push(block.input.command);
      }
    }
    for (const used of usage.values()) {
      all.written += used.output_tokens ?? 0;
      all.read += (used.input_tokens ?? 0) + (used.cache_creation_input_tokens ?? 0);
      all.readAgain += used.cache_read_input_tokens ?? 0;
    }
    const join = (some: typeof texts) => some.map(({ text }) => text).join("\n\n");
    all.text = [all.text, join(texts)].filter(Boolean).join("\n\n");
    all.answer = [all.answer, join(texts.filter(({ at }) => at > lastWork))].filter(Boolean).join("\n\n");
  }
  return all;
}

/** The lines of a session, and of helpers it started. */
async function linesOf(session: string): Promise<Line[]> {
  for (const project of await readdir(PROJECTS)) {
    const main = path.join(PROJECTS, project, `${session}.jsonl`);
    const text = await readFile(main, "utf8").catch(() => null);
    if (text === null) continue;
    const helpers = path.join(PROJECTS, project, session, "subagents");
    const names = (await readdir(helpers).catch(() => [])).filter((name) => name.endsWith(".jsonl"));
    const more = await Promise.all(names.map((name) => readFile(path.join(helpers, name), "utf8")));
    return [text, ...more].flatMap((one) =>
      one
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Line),
    );
  }
  throw new Error(`There is no record of session ${session}.`);
}
