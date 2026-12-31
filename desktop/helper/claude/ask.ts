import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { AttachedFile } from "../../shared/attached";
import type { Board } from "../../shared/board";
import type { Plan, Work } from "../../shared/chat";
import type { AskEvent } from "../../shared/protocol";
import { brokenPlan } from "../drawing/rules";
import { loadSettings } from "../storage/settings";
import type { TryOut } from "../storage/try-out";
import { askToCheckTool, checkTool } from "./check-tools";
import { flowTools } from "./flow-tools";
import { follow, lightUpTool, said } from "./follow";
import { historyTools } from "./history-tools";
import { messageWith } from "./message";
import { answerPrompt, describeBoard } from "./prompts";
import { sessionIn } from "./session";

type Question = {
  root: string;
  board: Board;
  question: string;
  files?: AttachedFile[];
  session?: string;
  abort: AbortController;
  /** Whether changes can be made from the chat: the code is the person's own folder. */
  canChange: boolean;
  /** Runs checks on the code, if the person allowed that. */
  trying?: TryOut;
  /** The change of this chat that could be committed. */
  toCommit?: Work;
};

/** Answers a question about a repository, streaming text and the parts it points at. */
export async function* ask(asked: Question): AsyncGenerator<AskEvent> {
  const { root, board, question, files, session, abort, canChange, trying, toCommit } = asked;
  /** What the tools want the app to do. */
  const shown: AskEvent[] = [];
  const emit = (event: AskEvent) => void shown.push(event);
  const { answerWith } = await loadSettings();
  const messages = query({
    prompt: messageWith(question, files),
    options: {
      ...(await sessionIn({
        root,
        model: answerWith,
        system: `${answerPrompt(canChange, !!trying)}\n\n${describeBoard(board)}`,
        tools: [
          lightUpTool(board, emit),
          ...historyTools(root, emit),
          // A table map has no flows.
          ...(board.map ? [] : flowTools(root, board, emit)),
          ...(canChange ? [planTool(board, emit), commitTool(toCommit, emit)] : []),
          ...(canChange ? [trying ? checkTool(trying) : askToCheckTool(emit)] : []),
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

const commitTool = (work: Work | undefined, emit: (event: AskEvent) => void) =>
  tool(
    "offer_commit",
    "Opens what a commit of the change from this chat would hold, for the person to commit it, and to push it if they like.",
    {},
    async () => {
      if (!work)
        return said(
          "There is nothing to commit: no change from this chat is in their folder and not committed yet. Tell them that, and that Jigsaw commits only what was changed in its chats.",
        );
      emit({ type: "commit", copy: work.copy });
      return said(
        "It is open. It is not committed yet, they do that there. Write one short sentence that says so.",
      );
    },
  );

/** A plan, with the answer to what else was asked. */
type Proposal = Plan & { answer?: string };

const planTool = (board: Board, emit: (event: AskEvent) => void) =>
  tool(
    "propose_change",
    "Starts a change to the code, in a copy. The person sees what it will do. It only waits for them if they have something to decide.",
    {
      title: z
        .string()
        .describe(
          "What is different once it is made, in 2 to 7 plain words: 'Failed emails are tried again'",
        ),
      what: z
        .string()
        .describe(
          "What will happen then that does not happen now, and anything they must know, in one to three plain sentences without code names",
        ),
      parts: z.array(z.string()).describe("Ids of the parts whose code will change"),
      decide: z
        .string()
        .optional()
        .describe(
          "Leave this out, and the change starts by itself. Only if it does something they did not ask for and would want to know first, such as deleting saved data, costing money or breaking something others use: that, as one short plain question. The change then waits for a yes",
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
      return said("They see it. You are done.");
    },
  );
