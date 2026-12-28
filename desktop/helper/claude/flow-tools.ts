import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { FlowSpec, type Board } from "../../shared/board";
import type { AskEvent } from "../../shared/protocol";
import { brokenFlow } from "../drawing/rules";
import { verifyFlow } from "../drawing/verify";

/** After this many tries, what the code does back up is shown. */
const MAX_TRIES = 3;

const said = (text: string, isError = false) => ({ content: [{ type: "text" as const, text }], isError });

/** Lets Claude offer a flow with an answer, and show one on the board. `emit` tells the app. */
export function flowTools(root: string, board: Board, emit: (event: AskEvent) => void) {
  const has = (id: string) => board.flows.find((flow) => flow.id === id);
  const unknown = () =>
    said(`The board has no such flow. It has: ${board.flows.map((f) => f.id).join(", ") || "none"}`, true);
  let tries = 0;

  const offer = tool(
    "offer_flow",
    "Has the app ask the person, under your answer, whether to show it moving on the board.",
    {
      title: FlowSpec.shape.title.describe("What they would see, in a few plain words: 'A payment fails'"),
      flow: z
        .string()
        .optional()
        .describe("The id of a flow the board has already, if it shows exactly this"),
    },
    async ({ title, flow: id }) => {
      const flow = id ? has(id) : undefined;
      if (id && !flow) return unknown();
      emit({ type: "offer", title: flow?.title ?? title, flow });
      return said("The app will ask. Now write your answer, without mentioning this.");
    },
  );
  const play = tool(
    "play_flow",
    "Plays a flow that the board has already.",
    { flow: z.string().describe("Its id") },
    async ({ flow: id }) => {
      const flow = has(id);
      if (!flow) return unknown();
      emit({ type: "flow", flow });
      return said("It is playing.");
    },
  );
  const make = tool(
    "make_flow",
    "Makes a new flow and plays it on the board. Every quote is looked up in the code.",
    FlowSpec.shape,
    async (spec) => {
      tries++;
      const { flow, problems } = await verifyFlow(root, board, spec);
      const wrong = [...problems, ...brokenFlow(spec)];
      if (!flow || (wrong.length && tries < MAX_TRIES))
        return said(`Not shown yet. Fix this and send the whole flow again:\n${wrong.join("\n")}`, true);
      emit({ type: "flow", flow });
      return said("It is playing.");
    },
  );
  return [offer, play, make];
}
