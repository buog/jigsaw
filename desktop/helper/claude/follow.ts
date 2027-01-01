import path from "node:path";
import { tool, type SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { Board } from "../../shared/board";
import type { AskEvent } from "../../shared/protocol";
import { editIn } from "./edits";
import { failureOf, filesChangedIn, filesReadIn } from "./session";

export const said = (text: string, isError = false) => ({
  content: [{ type: "text" as const, text }],
  isError,
});

const MAX_SHOWN = 60;
const short = (text: string) => (text.length > MAX_SHOWN ? `${text.slice(0, MAX_SHOWN)}…` : text);

/** Lets Claude point at parts of the board, and say what the chat is about. */
export function lightUpTool(board: Board, emit: (event: AskEvent) => void) {
  const known = new Set(board.parts.map((p) => p.id));
  return tool(
    "light_up",
    "Point the camera at parts of the diagram.",
    {
      ids: z.array(z.string()),
      topic: z
        .string()
        .max(60)
        .optional()
        .describe(
          "What this conversation is about by now, in 2 to 6 plain words, to find it again later: 'Why receipts arrive late'. Leave out if it is still about the same",
        ),
    },
    async ({ ids, topic }) => {
      if (topic) emit({ type: "title", title: topic });
      const parts = ids.filter((id) => known.has(id));
      if (parts.length) emit({ type: "highlight", parts });
      return said(parts.length ? "Shown." : `Use these ids: ${[...known].join(", ")}`);
    },
  );
}

/** Lets Claude say which steps a change takes, and which one it is at. */
export function stepsTool(emit: (event: AskEvent) => void) {
  let steps: string[] = [];
  return {
    showSteps: tool(
      "show_steps",
      "Shows the person the steps of the change and which one you are at. Call it again with all steps each time you start the next one.",
      {
        steps: z
          .array(z.string().min(1).max(60))
          .min(2)
          .max(6)
          .describe(
            "In the order you do them, each in 2 to 8 plain words that start with a verb: 'Try failed emails again'",
          ),
        current: z.number().int().min(1).describe("The step you are starting now. The first is 1"),
      },
      async (shown) => {
        steps = shown.steps;
        const done = Math.min(shown.current, steps.length) - 1;
        emit({ type: "checklist", checklist: { steps, done } });
        return said("Shown.");
      },
    ),
    /** Checks off what is left, as Claude does not always say so itself. */
    allDone() {
      if (steps.length) emit({ type: "checklist", checklist: { steps, done: steps.length } });
    },
  };
}

/** Passes on what a session writes and does, with what its tools want the app to do. */
export async function* follow(
  messages: AsyncIterable<SDKMessage>,
  root: string,
  /** Filled by the tools. */
  shown: AskEvent[],
): AsyncGenerator<AskEvent> {
  let started = false;
  let written = 0;
  /** What was written before the message that is coming in, as each message counts from zero. */
  let writtenBefore = 0;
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
      if (event.type === "message_start") writtenBefore = written;
      if (event.type === "message_delta") {
        written = writtenBefore + event.usage.output_tokens;
        yield { type: "tokens", written };
      }
    }
    for (const file of filesReadIn(root, message))
      yield { type: "progress", text: `Read ${path.basename(file)}` };
    for (const what of searchesIn(message)) yield { type: "progress", text: `Searched for “${short(what)}”` };
    for (const file of filesChangedIn(root, message))
      yield { type: "progress", text: `Changed ${path.basename(file)}`, file };
    for (const command of commandsIn(message)) yield { type: "progress", text: `Ran ${short(command)}` };
    const edit = editIn(root, message);
    if (edit) yield { type: "edit", edit };
    yield* shown.splice(0);
    const failure = failureOf(message);
    if (failure) yield { type: "error", message: failure };
  }
}

/** What Claude looks for in this message, in files or in their names. */
const searchesIn = (message: SDKMessage) =>
  message.type !== "assistant"
    ? []
    : message.message.content.flatMap((block) =>
        block.type === "tool_use" && (block.name === "Grep" || block.name === "Glob")
          ? [String((block.input as { pattern?: unknown }).pattern)]
          : [],
      );

/** The commands Claude runs in this message. */
const commandsIn = (message: SDKMessage) =>
  message.type !== "assistant"
    ? []
    : message.message.content.flatMap((block) =>
        block.type === "tool_use" &&
        block.name.endsWith("run_checks") &&
        !block.name.endsWith("ask_to_run_checks")
          ? [String((block.input as { command?: unknown }).command)]
          : [],
      );

const isMakingFlow = (block: { type: string; name?: string }) =>
  block.type === "tool_use" && !!block.name?.endsWith("make_flow");
