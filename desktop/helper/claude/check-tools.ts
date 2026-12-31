import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { AskEvent } from "../../shared/protocol";
import type { TryOut } from "../storage/try-out";
import { said } from "./follow";

/** What a run of the tests said, for whoever wants to know. */
export type OnTests = (passed: boolean) => Promise<void> | void;

/** Lets Claude run a project's own checks, in a copy without network. Only for a project the person allowed it for. */
export const checkTool = ({ run }: TryOut, onTests?: OnTests) =>
  tool(
    "run_checks",
    "Runs a command of this project, such as its tests or its type check, on the code as it is now. It runs in a copy that is thrown away, without internet, keys or .env files. Whatever it writes is lost.",
    {
      command: z
        .string()
        .describe(
          "As typed in a terminal, such as 'npm test'. Look up how this project does it first. Do not hide a failure, such as with '|| true'",
        ),
      folder: z
        .string()
        .optional()
        .describe("Where to run it, from the repository root. The root if left out"),
      tests: z.boolean().describe("Whether this runs tests, and not only another check"),
    },
    async ({ command, folder, tests }) => {
      const { ok, said: output } = await run(command, folder);
      if (tests) await onTests?.(ok);
      return said(`${ok ? "It succeeded." : "It failed."}\n\n${output || "It printed nothing."}`);
    },
  );

/** Before the person allowed it, Claude can only ask. */
export const askToCheckTool = (emit: (event: AskEvent) => void) =>
  tool(
    "ask_to_run_checks",
    "Asks the person to let you run the tests and other checks of this project. Nothing runs yet.",
    {},
    async () => {
      emit({ type: "allow" });
      return said(
        "They see the question with a button below your answer, so do not ask it yourself. Go on without running anything, and say that it was not run.",
      );
    },
  );
