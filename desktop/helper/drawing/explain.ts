import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Board } from "../../shared/board";
import { rootId } from "../../shared/board-id";
import type { Change } from "../../shared/changes";
import { Explanation, type Difference } from "../../shared/explanation";
import { parseDiff } from "../../shared/diff";
import { quotedFiles } from "../../shared/quoted-files";
import { EXPLAIN_CHANGE, explainRequest } from "../claude/prompts";
import { askFor } from "../claude/submit";
import { loadBoard } from "../storage/boards";
import { changedIn, cut, filesAddedIn, MAX_PATCH_CHARS } from "../storage/commits";
import { codeRoot } from "../storage/folders";
import { explainedFile } from "../storage/paths";
import { changesOf } from "./changes";
import { brokenDifferences } from "./rules";

const working = new Map<string, Promise<Difference[]>>();

/** What a change made different on a board, part by part. Worked out by Claude once, and then kept. */
export function explain(boardId: string, sha: string): Promise<Difference[]> {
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
const VERSION = 2;
type Kept = { version: number; differences: Difference[] };

async function work(boardId: string, sha: string) {
  const [board, change] = await find(boardId, sha);
  const file = explainedFile(boardId, change.shas ? `${sha}-${change.shas.length}` : sha);
  const kept = await readFile(file, "utf8")
    .then((text) => JSON.parse(text) as Kept)
    .catch(() => null);
  // The board may have been drawn again since, with other parts.
  const fits = kept?.version === VERSION && kept.differences.every(({ part }) => has(board, part));
  if (fits) return kept.differences;

  const { root, patch } = await readChange(boardId, board, change);
  const made = await filesAddedIn(root, change.before!, sha);
  // People and models were there before the code that names them.
  const newParts = board.parts
    .filter((p) => !["person", "model"].includes(p.kind) && p.proof.every(({ file: f }) => made.has(f)))
    .map(({ id }) => id);
  const differences = patch ? await askClaude({ root, board, change, patch, newParts }) : [];
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ version: VERSION, differences } satisfies Kept));
  return differences;
}
const has = (board: Board, part: string) => board.parts.some(({ id }) => id === part);

async function find(boardId: string, sha: string): Promise<[Board, Change]> {
  const [board, change] = await Promise.all([loadBoard(boardId), findChange(boardId, sha)]);
  if (!board || !change) throw new Error("This change is no longer listed.");
  return [board, change];
}

async function readChange(boardId: string, board: Board, { before, sha }: Change) {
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

type Subject = {
  root: string;
  board: Board;
  change: Change;
  patch: string;
  /** Parts whose code was all made by the change. */
  newParts: string[];
};

function askClaude({ root, board, change, patch, newParts }: Subject): Promise<Difference[]> {
  const check = (some: Difference[]) => brokenDifferences(board, { files: parseDiff(patch), newParts }, some);
  return askFor({
    root,
    system: EXPLAIN_CHANGE,
    prompt: explainRequest(board, change.title, cut(patch, MAX_PATCH_CHARS), newParts),
    tool: { name: "submit_differences", about: "Submit what is different.", shape: Explanation.shape },
    check: ({ differences }) => check(differences),
    // After the last try, what is right is still worth showing.
    accept: ({ differences }) => differences.filter((one) => !check([one]).length),
    failure: "Claude could not say what is different. Try again.",
  });
}
