import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import type { z } from "zod";
import { loadSettings } from "../storage/settings";
import { failureOf, sessionIn } from "./session";

const TIME_LIMIT_MS = 2 * 60_000;
const MAX_TRIES = 3;

type Task<Shape extends z.ZodRawShape, Result> = {
  root: string;
  system: string;
  prompt: string;
  /** What Claude calls to hand it in. */
  tool: { name: string; about: string; shape: Shape };
  /** What is wrong with it. */
  check(answer: z.infer<z.ZodObject<Shape>>): string[] | Promise<string[]>;
  /** Makes the most of an answer. After the last try some of it may still be wrong. Null if it is no use. */
  accept(answer: z.infer<z.ZodObject<Shape>>): Result | null | Promise<Result | null>;
  /** What to say if nothing usable came back. */
  failure: string;
};

/** Asks Claude for one small answer from what is in the request, and has it fix what is wrong with it. */
export async function askFor<Shape extends z.ZodRawShape, Result>(task: Task<Shape, Result>) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIME_LIMIT_MS);
  let found: Result | null = null;
  let tries = 0;
  const submit = tool(
    task.tool.name,
    `${task.tool.about} Returns any problems to fix.`,
    task.tool.shape,
    async (input) => {
      const answer = input as z.infer<z.ZodObject<Shape>>;
      const problems = await task.check(answer);
      if (problems.length && ++tries < MAX_TRIES)
        return {
          content: [{ type: "text", text: `Not accepted yet:\n- ${problems.join("\n- ")}` }],
          isError: true,
        };
      found = await task.accept(answer);
      return { content: [{ type: "text", text: "Accepted. You are finished." }] };
    },
  );
  try {
    const { answerWith } = await loadSettings();
    const { root, system } = task;
    const messages = query({
      prompt: task.prompt,
      options: {
        ...(await sessionIn({ root, model: answerWith, system, tools: [submit], abort })),
        // All it needs is in the request.
        tools: [],
        effort: "low",
        maxTurns: 8,
        persistSession: false,
      },
    });
    for await (const message of messages) {
      if (found) break;
      const failure = failureOf(message);
      if (failure) throw new Error(failure);
    }
  } catch (e) {
    if (!found) throw abort.signal.aborted ? new Error("This took too long. Try again.") : e;
  } finally {
    clearTimeout(timer);
  }
  if (!found) throw new Error(task.failure);
  return found as Result;
}
