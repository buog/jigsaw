import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { AskEvent } from "../../shared/protocol";
import { brokenNext } from "../drawing/rules";
import { said } from "./follow";

/** Lets Claude end an answer with something to decide, which the person does with a click. */
export const nextTool = (emit: (event: AskEvent) => void) =>
  tool(
    "ask_next",
    "Asks the person one thing under your answer, with buttons that answer it.",
    {
      question: z
        .string()
        .describe(
          "The one thing to decide, in at most 100 characters and in plain words: 'Should failed emails be tried again?'",
        ),
      replies: z
        .array(z.string())
        .min(1)
        .max(2)
        .describe(
          "What they can answer, the one you would pick first. Each says what happens then, in 1 to 4 words and at most 24 characters: 'Try them again'. Two only if both lead to something. The app adds 'Not now' itself, so never give a no",
        ),
    },
    async (next) => {
      const wrong = brokenNext(next);
      if (wrong.length) return said(`Not shown yet. Fix this:\n- ${wrong.join("\n- ")}`, true);
      emit({ type: "next", next });
      return said(
        "They see it under your answer. If you have not written the answer yet, write it now, without this question. If you have, you are done: write nothing more.",
      );
    },
  );
