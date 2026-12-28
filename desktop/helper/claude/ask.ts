import path from "node:path";
import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { Board } from "../../shared/board";
import type { AskEvent } from "../../shared/protocol";
import { loadSettings } from "../storage/settings";
import { flowTools } from "./flow-tools";
import { ANSWER, describeBoard } from "./prompts";
import { failureOf, filesReadIn, readOnlySession } from "./session";

type Question = { root: string; board: Board; question: string; session?: string; abort: AbortController };

/** Answers a question about a repository, streaming text and the parts it points at. */
export async function* ask({ root, board, question, session, abort }: Question): AsyncGenerator<AskEvent> {
  const known = new Set(board.parts.map((p) => p.id));
  /** What the tools want the app to do. */
  const shown: AskEvent[] = [];
  const lightUp = tool(
    "light_up",
    "Point the camera at parts of the diagram.",
    { ids: z.array(z.string()) },
    async ({ ids }) => {
      const parts = ids.filter((id) => known.has(id));
      if (parts.length) shown.push({ type: "highlight", parts });
      return {
        content: [
          { type: "text", text: parts.length ? "Shown." : `Use these ids: ${[...known].join(", ")}` },
        ],
      };
    },
  );

  const { answerWith } = await loadSettings();
  const messages = query({
    prompt: question,
    options: {
      ...(await readOnlySession({
        root,
        model: answerWith,
        system: `${ANSWER}\n\n${describeBoard(board)}`,
        // A table map has no flows.
        tools: board.map ? [lightUp] : [lightUp, ...flowTools(root, board, (event) => shown.push(event))],
        abort,
      })),
      effort: "low",
      maxTurns: 40,
      includePartialMessages: true,
      resume: session,
    },
  });

  let started = false;
  for await (const message of messages) {
    if (message.type === "system" && message.subtype === "init")
      yield { type: "session", id: message.session_id };
    if (message.type === "stream_event") {
      const { event } = message;
      if (event.type === "content_block_start" && isMakingFlow(event.content_block))
        yield { type: "progress", text: "Working out the steps" };
      const newBlock = event.type === "content_block_start" && event.content_block.type === "text";
      if (newBlock && started) yield { type: "text", text: "\n\n" };
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        started = true;
        yield { type: "text", text: event.delta.text };
      }
    }
    for (const file of filesReadIn(root, message))
      yield { type: "progress", text: `Reading ${path.basename(file)}` };
    yield* shown.splice(0);
    const failure = failureOf(message);
    if (failure) yield { type: "error", message: failure };
  }
}

const isMakingFlow = (block: { type: string; name?: string }) =>
  block.type === "tool_use" && !!block.name?.endsWith("make_flow");
