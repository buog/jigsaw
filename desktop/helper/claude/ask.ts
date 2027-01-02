import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { AttachedFile } from "../../shared/attached";
import type { Board } from "../../shared/board";
import type { Plan, Work } from "../../shared/chat";
import { errorMessage } from "../../shared/errors";
import type { AskEvent } from "../../shared/protocol";
import { brokenPlan } from "../drawing/rules";
import { planFolder } from "../storage/commit-change";
import { loadSettings } from "../storage/settings";
import { CAN_RUN, type TryOut } from "../storage/try-out";
import { askToCheckTool, checkTool } from "./check-tools";
import { flowTools } from "./flow-tools";
import { follow, lightUpTool, said } from "./follow";
import { historyTools } from "./history-tools";
import { messageWith } from "./message";
import { nextTool } from "./next-tool";
import { answerPrompt, describeBoard } from "./prompts";
import { sessionIn } from "./session";
import { untilStopped } from "./stopping";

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
  const setup = await sessionIn({
    root,
    model: answerWith,
    system: `${answerPrompt(canChange, !!trying, CAN_RUN)}\n\n${describeBoard(board)}`,
    tools: [
      lightUpTool(board, emit),
      nextTool(emit),
      ...historyTools(root, emit),
      // A table map has no flows.
      ...(board.map ? [] : flowTools(root, board, emit)),
      ...(canChange ? [planTool(board, emit), commitTool(root, toCommit, emit)] : []),
      ...(canChange && trying ? [checkTool(trying)] : []),
      ...(canChange && CAN_RUN && !trying ? [askToCheckTool(emit)] : []),
    ],
    abort,
  });
  const messages = untilStopped(
    (kill) =>
      query({
        prompt: messageWith(question, files),
        options: {
          ...setup,
          abortController: kill,
          effort: "medium",
          maxTurns: 60,
          includePartialMessages: true,
          resume: session,
        },
      }),
    abort.signal,
  );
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

const OPEN =
  "It is open. It is not committed yet, they do that there. Write one short sentence that says so.";

export const commitTool = (root: string, work: Work | undefined, emit: (event: AskEvent) => void) =>
  tool(
    "offer_commit",
    "Opens what a commit would hold, for the person to commit it, and to push it if they like. It can hold anything in their folder that is not committed, whoever made it: this chat, another one, or they themselves.",
    {
      what: z
        .enum(["change", "folder"])
        .describe(
          "'change' for only the change made in this chat. 'folder' for all that is not committed, or for the files you name",
        ),
      files: z
        .array(z.string())
        .optional()
        .describe(
          "Only with 'folder', and only if they want some of it: the paths, as read_changes lists them. They can still pick others",
        ),
      message: z
        .string()
        .optional()
        .describe(
          "Needed with 'folder': what is different now, in 2 to 10 plain words, from what read_changes shows",
        ),
    },
    async ({ what, files, message }) => {
      if (what === "change" && work) {
        emit({ type: "commit", copy: work.copy });
        return said(OPEN);
      }
      const plan = await planFolder(root).catch((e: unknown) => errorMessage(e));
      if (typeof plan === "string") return said(`It cannot be committed now: ${plan}`, true);
      const all = plan.files;
      if (!all.length) return said("Everything in their folder is committed already. Tell them that.");
      const wrong = files?.filter((file) => !all.includes(file)) ?? [];
      if (wrong.length)
        return said(`Already committed, or not there: ${wrong.join(", ")}. ${stillLoose(all)}`, true);
      if (what === "change")
        return said(
          `No change of this chat waits for a commit. ${stillLoose(all)} If that is what they want to commit, call this again with 'folder'.`,
          true,
        );
      if (!message?.trim()) return said("Say in message what is different now.", true);
      emit({ type: "commit", folder: { message: message.trim(), files } });
      return said(OPEN);
    },
  );

const MOST_NAMED = 100;
const stillLoose = (files: string[]) =>
  `Not committed in their folder: ${files.slice(0, MOST_NAMED).join(", ")}${files.length > MOST_NAMED ? ` and ${files.length - MOST_NAMED} more` : ""}.`;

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
