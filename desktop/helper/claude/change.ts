import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { AttachedFile } from "../../shared/attached";
import type { Board } from "../../shared/board";
import { parseDiff } from "../../shared/diff";
import { Explanation, type Difference } from "../../shared/explanation";
import type { AskEvent } from "../../shared/protocol";
import { brokenDifferences } from "../drawing/rules";
import { patchOf } from "../storage/copies";
import { isPrivate } from "../storage/private-files";
import { resolveInside } from "../storage/repository";
import { loadSettings } from "../storage/settings";
import { CAN_RUN, type TryOut } from "../storage/try-out";
import { nameIn } from "../storage/windows";
import { askToCheckTool, checkTool, type OnTests } from "./check-tools";
import { wholeFile } from "./edits";
import { follow, said, stepsTool } from "./follow";
import { messageWith } from "./message";
import { describeBoard, changePrompt } from "./prompts";
import { sessionIn } from "./session";
import { untilStopped } from "./stopping";

/** After this many tries, what the code does back up is shown. */
const MAX_TRIES = 3;

type Task = {
  /** The copy to change. */
  dir: string;
  board: Board;
  request: string;
  files?: AttachedFile[];
  session?: string;
  /** Runs checks on the copy, if the person allowed that. */
  trying?: TryOut;
  onTests: OnTests;
  abort: AbortController;
  onDifferences(title: string, differences: Difference[]): void;
};

/** Changes a copy of the code as asked, streaming what it does. */
export async function* change(task: Task): AsyncGenerator<AskEvent> {
  const { dir, board, request, files: attached, session, trying, abort } = task;
  let tries = 0;
  const shown: AskEvent[] = [];
  const { showSteps, allDone } = stepsTool((event) => shown.push(event));
  const remove = tool(
    "delete_file",
    "Deletes one file.",
    { file: z.string().describe("Path from the repository root") },
    async ({ file }) => {
      const full = await resolveInside(dir, file);
      if (!full || full === dir || (await isPrivate(dir, nameIn(dir, full))))
        return said("There is no such file to delete.", true);
      const text = await readFile(full, "utf8").catch(() => "");
      await rm(full);
      const name = nameIn(dir, full);
      shown.push({ type: "progress", text: `Deleted ${path.basename(name)}`, file: name });
      const edit = wholeFile(name, "removed", text);
      if (edit) shown.push({ type: "edit", edit });
      return said("Deleted.");
    },
  );
  const finish = tool(
    "submit_change",
    "Shows on the board what is different. Every quote is looked up in what you changed.",
    {
      title: z
        .string()
        .max(60)
        .describe("What is different now, in 2 to 7 plain words: 'Failed emails are tried again'"),
      ...Explanation.shape,
    },
    async ({ title, differences }) => {
      const files = parseDiff(await patchOf(dir));
      const check = (some: Difference[]) => brokenDifferences(board, { files, newParts: [] }, some);
      const wrong = check(differences);
      if (wrong.length && ++tries < MAX_TRIES)
        return said(`Not shown yet. Fix this and submit all of it again:\n- ${wrong.join("\n- ")}`, true);
      task.onDifferences(
        title,
        differences.filter((one) => !check([one]).length),
      );
      allDone();
      return said("Shown. Now write your last sentences.");
    },
  );
  const { answerWith } = await loadSettings();
  const setup = await sessionIn({
    root: dir,
    model: answerWith,
    system: `${changePrompt(!!trying, CAN_RUN)}\n\n${describeBoard(board)}`,
    tools: [
      showSteps,
      remove,
      ...(trying ? [checkTool(trying, task.onTests)] : []),
      ...(CAN_RUN && !trying ? [askToCheckTool((event) => shown.push(event))] : []),
      finish,
    ],
    abort,
    editable: true,
  });
  const messages = untilStopped(
    (kill) =>
      query({
        prompt: messageWith(request, attached),
        options: {
          ...setup,
          abortController: kill,
          effort: "high",
          maxTurns: 200,
          includePartialMessages: true,
          resume: session,
        },
      }),
    abort.signal,
  );
  yield* follow(messages, dir, shown);
}
