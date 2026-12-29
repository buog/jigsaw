import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { Board } from "../../shared/board";
import type { Plan } from "../../shared/chat";
import type { AskEvent } from "../../shared/protocol";
import { brokenPlan } from "../drawing/rules";
import { loadSettings } from "../storage/settings";
import { flowTools } from "./flow-tools";
import { follow, lightUpTool, said } from "./follow";
import { answerPrompt, describeBoard } from "./prompts";
import { sessionIn } from "./session";

type Question = {
  root: string;
  board: Board;
  question: string;
  session?: string;
  abort: AbortController;
  /** Whether changes can be made from the chat: the code is the person's own folder. */
  canChange: boolean;
};

/** Answers a question about a repository, streaming text and the parts it points at. */
export async function* ask(asked: Question): AsyncGenerator<AskEvent> {
  const { root, board, question, session, abort, canChange } = asked;
  /** What the tools want the app to do. */
  const shown: AskEvent[] = [];
  const emit = (event: AskEvent) => void shown.push(event);
  const { answerWith } = await loadSettings();
  const messages = query({
    prompt: question,
    options: {
      ...(await sessionIn({
        root,
        model: answerWith,
        system: `${answerPrompt(canChange)}\n\n${describeBoard(board)}`,
        tools: [
          lightUpTool(board, emit),
          // A table map has no flows.
          ...(board.map ? [] : flowTools(root, board, emit)),
          ...(canChange ? [planTool(board, emit)] : []),
        ],
        abort,
      })),
      effort: "medium",
      maxTurns: 60,
      includePartialMessages: true,
      resume: session,
    },
  });
  let planned = false;
  for await (const event of follow(messages, root, shown)) {
    // A proposal says it all. Claude likes to add that there is one.
    if (planned && event.type === "text") continue;
    if (event.type !== "plan") yield event;
    else {
      planned = true;
      const { answer, ...plan } = event.plan as Proposal;
      yield { type: "plan", plan };
      if (answer) yield { type: "text", text: answer };
    }
  }
}

/** A plan, with the answer to what else was asked. */
type Proposal = Plan & { answer?: string };

const planTool = (board: Board, emit: (event: AskEvent) => void) =>
  tool(
    "propose_change",
    "Shows the person what you want to change in the code, with a button to have it made.",
    {
      title: z
        .string()
        .describe(
          "What is different once it is made, in 2 to 7 plain words: 'Failed emails are tried again'",
        ),
      what: z
        .string()
        .describe(
          "What will happen then that does not happen now, and anything they must know before they agree, in one to three plain sentences without code names",
        ),
      parts: z.array(z.string()).describe("Ids of the parts whose code will change"),
      small: z
        .boolean()
        .optional()
        .describe(
          "True only if exactly this was asked for, it is a few lines, and there is nothing to decide. It is then made at once",
        ),
      answer: z
        .string()
        .optional()
        .describe(
          "Only if they also asked a question: the answer to it. Anything you write later is not shown",
        ),
    },
    async (plan) => {
      const wrong = brokenPlan(board, plan);
      if (wrong.length) return said(`Not shown yet. Fix this:\n- ${wrong.join("\n- ")}`, true);
      emit({ type: "plan", plan });
      return said("They see it, with its button. You are done.");
    },
  );
