import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import type { Board } from "../../shared/board";
import { rootId } from "../../shared/board-id";
import type { Change } from "../../shared/changes";
import { ChangeExplanation, type Difference, type Explained } from "../../shared/explanation";
import { parseDiff } from "../../shared/diff";
import { quotedFiles } from "../../shared/quoted-files";
import { EXPLAIN_CHANGE, explainRequest } from "../claude/prompts";
import { askFor } from "../claude/submit";
import { loadBoard } from "../storage/boards";
import { changedIn, cut, filesAddedIn, MAX_PATCH_CHARS } from "../storage/commits";
import { codeRoot } from "../storage/folders";
import { explainedFile } from "../storage/paths";
import { changesOf } from "./changes";
import { brokenDifferences, brokenWatch, mayBeWatched } from "./rules";

const working = new Map<string, Promise<Explained>>();

/** What a change made different on a board, part by part. Worked out by Claude once, and then kept. */
export function explain(boardId: string, sha: string): Promise<Explained> {
  const key = `${boardId} ${sha}`;
  const started = working.get(key) ?? work(boardId, sha).finally(() => working.delete(key));
  working.set(key, started);
  return started;
}

/** The code of a change. Files that the board quotes come first. */
export async function changedCode(boardId: string, sha: string): Promise<string> {
  const [board, change] = await find(boardId, sha);
  return (await readChange(boardId, board, change)).patch;
}

/** Counts up when what is kept no longer has all that is asked for. */
const VERSION = 4;
type Kept = { version: number } & Explained;

async function work(boardId: string, sha: string): Promise<Explained> {
  const [board, change] = await find(boardId, sha);
  const file = explainedFile(boardId, nameOf(change));
  const kept = await readFile(file, "utf8")
    .then((text) => JSON.parse(text) as Kept)
    .catch(() => null);
  // The board may have been drawn again since, with other parts.
  const fits = kept?.version === VERSION && kept.differences.every(({ part }) => has(board, part));
  if (fits) return { differences: kept.differences, watch: kept.watch };

  const { root, patch } = await readChange(boardId, board, change);
  const made = await filesAddedIn(root, change.before!, sha);
  // People and models were there before the code that names them.
  const newParts = board.parts
    .filter((p) => !["person", "model"].includes(p.kind) && p.proof.every(({ file: f }) => made.has(f)))
    .map(({ id }) => id);
  const explained = patch ? await askClaude({ root, board, change, patch, newParts }) : { differences: [] };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ version: VERSION, ...explained } satisfies Kept));
  return explained;
}
/** A change of several commits can still grow. */
export const nameOf = ({ sha, shas }: Change) => (shas ? `${sha}-${shas.length}` : sha);
const has = (board: Board, part: string) => board.parts.some(({ id }) => id === part);

export async function find(boardId: string, sha: string): Promise<[Board, Change]> {
  const [board, change] = await Promise.all([loadBoard(boardId), findChange(boardId, sha)]);
  if (!board || !change) throw new Error("This change is no longer listed.");
  return [board, change];
}

export async function readChange(boardId: string, board: Board, { before, sha }: Change) {
  const root = await codeRoot(boardId);
  const changed = before && (await changedIn(root, before, sha, quotedFiles(board)));
  if (!changed) throw new Error("The code of this change is not here yet. Try again in a moment.");
  return { root, patch: changed.patch };
}

async function findChange(boardId: string, sha: string): Promise<Change | undefined> {
  const project = await loadBoard(rootId(boardId));
  if (!project) return;
  const changes = await changesOf(rootId(boardId), project, await codeRoot(boardId));
  return changes.find((change) => change.sha === sha);
}

type Answer = z.infer<typeof ChangeExplanation>;
type Subject = {
  root: string;
  board: Board;
  change: Change;
  patch: string;
  /** Parts whose code was all made by the change. */
  newParts: string[];
};

function askClaude({ root, board, change, patch, newParts }: Subject): Promise<Explained> {
  const check = (some: Difference[]) => brokenDifferences(board, { files: parseDiff(patch), newParts }, some);
  /** Whether Claude was asked to think again about what can be watched. It may have a reason to say no. */
  let asked = false;
  function askToWatch({ differences, watch }: Answer) {
    if (asked || watch || board.map || !mayBeWatched(board, differences)) return [];
    asked = true;
    return [
      "watch: parts that work differently now are connected to each other. Does something travel between them in another way than before? If so, say what happens. If not, submit the same again",
    ];
  }
  return askFor({
    root,
    system: EXPLAIN_CHANGE,
    prompt: explainRequest(board, change.title, cut(patch, MAX_PATCH_CHARS), newParts),
    tool: { name: "submit_differences", about: "Submit what is different.", shape: ChangeExplanation.shape },
    check: (answer) => [...check(answer.differences), ...brokenWatch(answer.watch), ...askToWatch(answer)],
    // After the last try, what is right is still worth showing.
    accept(answer) {
      const differences = answer.differences.filter((one) => !check([one]).length);
      // A map of tables has no flows.
      const canWatch = differences.length && !board.map && !brokenWatch(answer.watch).length;
      return { differences, watch: canWatch ? (answer.watch ?? undefined) : undefined };
    },
    failure: "Claude could not say what is different. Try again.",
  });
}
