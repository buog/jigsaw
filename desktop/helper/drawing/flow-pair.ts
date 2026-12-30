import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Board, Flow } from "../../shared/board";
import type { Change } from "../../shared/changes";
import { parseDiff, type FileDiff } from "../../shared/diff";
import {
  FlowPairSpec,
  type Difference,
  type FlowPair,
  type FlowPairSpec as Pair,
} from "../../shared/explanation";
import { COMPARE_FLOWS, compareRequest } from "../claude/prompts";
import { askFor } from "../claude/submit";
import { cut, fileAt, MAX_PATCH_CHARS } from "../storage/commits";
import { explainedFile } from "../storage/paths";
import { explain, find, nameOf, readChange } from "./explain";
import { brokenFlowPair } from "./rules";
import { verifyFlow } from "./verify";

const working = new Map<string, Promise<FlowPair>>();

/** How something went before a change and how it goes since. Made by Claude once, and then kept. */
export function flowPairOf(boardId: string, sha: string): Promise<FlowPair> {
  const key = `${boardId} ${sha}`;
  const started = working.get(key) ?? work(boardId, sha).finally(() => working.delete(key));
  working.set(key, started);
  return started;
}

async function work(boardId: string, sha: string) {
  const [board, change] = await find(boardId, sha);
  const file = explainedFile(boardId, `${nameOf(change)}-flows`);
  const kept = await readFile(file, "utf8")
    .then((text) => JSON.parse(text) as FlowPair)
    .catch(() => null);
  // The board may have been drawn again since, with other parts.
  if (kept && fits(board, kept.before) && fits(board, kept.now)) return kept;

  const { differences, watch } = await explain(boardId, sha);
  if (!watch) throw new Error("There is nothing to watch in this change.");
  const { root, patch } = await readChange(boardId, board, change);
  const pair = await askClaude({ root, board, change, patch, title: watch, differences });
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(pair));
  return pair;
}

const fits = (board: Board, { steps }: Flow) =>
  steps.every(
    ({ focus, moves }) =>
      focus.every((id) => board.parts.some((part) => part.id === id)) &&
      moves.every(({ wire }) => board.wires.some(({ id }) => id === wire)),
  );

type Subject = {
  root: string;
  board: Board;
  change: Change;
  patch: string;
  /** What happens in both. */
  title: string;
  differences: Difference[];
};

function askClaude({ root, board, change, patch, title, differences }: Subject): Promise<FlowPair> {
  const check = (pair: Pair) => checkPair({ root, board, change, title, files: parseDiff(patch) }, pair);
  return askFor({
    root,
    system: COMPARE_FLOWS,
    prompt: compareRequest(board, change.title, title, differences, cut(patch, MAX_PATCH_CHARS)),
    tool: { name: "submit_flows", about: "Submit both flows.", shape: FlowPairSpec.shape },
    check: async (pair) => (await check(pair)).problems,
    // Half a comparison would mislead, so it is all right or not shown.
    accept: async (pair) => (await check(pair)).pair,
    failure: "Claude could not show this one moving. Try again.",
  });
}

type Context = Pick<Subject, "root" | "board" | "change" | "title"> & { files: FileDiff[] };

/** Looks each flow up in the code of its own time. The pair is null as long as anything is wrong with it. */
export async function checkPair({ root, board, change, title, files }: Context, pair: Pair) {
  const [before, now] = await Promise.all(
    (["before", "now"] as const).map((version) => {
      const commit = version === "before" ? change.before! : change.sha;
      const flow = { id: version, title, steps: pair[version] };
      return verifyFlow(root, board, flow, (file) => fileAt(root, commit, file));
    }),
  );
  const problems = [...before.problems, ...now.problems, ...brokenFlowPair(files, pair, board)];
  const right = !problems.length && before.flow && now.flow;
  return { problems, pair: right ? { before: before.flow!, now: now.flow! } : null };
}
