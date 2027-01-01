import { rename, rm } from "node:fs/promises";
import type { Board, Job, Stage } from "../../shared/board";
import { canGoDeeper, isFolder, isInside, isShared, parentOf, repoOf, rootId } from "../../shared/board-id";
import { errorMessage } from "../../shared/errors";
import { forgetInside, loadBoard, saveBoard } from "../storage/boards";
import { codeRoot, commitOf } from "../storage/folders";
import { newRepoDir, repoDir } from "../storage/paths";
import { clone } from "../storage/repository";
import { recentCommits } from "../storage/commits";
import { draw } from "./draw";
import { changesOn } from "./quoted";

const MAX_AT_ONCE = 3;
export type Report = (stage: Stage, filesRead: number) => void;
type Run = {
  job: Job;
  stop: AbortController;
  /** Only what a person asked for is shown and told about. The rest gives way to it. */
  kind: "asked" | "ahead" | "update";
};
const runs = new Map<string, Run>();

export const getJob = (id: string) => runs.get(id)?.job;

const working = () => [...runs].filter(([, run]) => run.job.state === "working");

/** Ids of the parts of this board whose insides a person is having drawn. */
export const drawingInside = (id: string) =>
  working().flatMap(([other, run]) => {
    const parent = parentOf(other);
    return run.kind === "asked" && parent?.board === id ? parent.part : [];
  });

/** A failed redraw should not hide the board that is still there. */
export function dismissFailure(id: string) {
  if (getJob(id)?.state === "failed") runs.delete(id);
}

/** Whether a person is having this project, or anything inside it, drawn. */
export const isBeingRead = (id: string) =>
  working().some(([other, run]) => run.kind === "asked" && rootId(other) === rootId(id));

/** Forgets failures of a project that is going away, and stops what is drawn of it in the background. */
export function forgetJobs(id: string) {
  for (const other of [...runs.keys()]) if (rootId(other) === rootId(id)) cancelJob(other);
}

/** Stops a drawing and leaves everything as it was. */
export function cancelJob(id: string) {
  runs.get(id)?.stop.abort();
  runs.delete(id);
}

/** Starts drawing because a person asked, and ends when that does. Does nothing if this board is already being drawn. */
export function startJob(id: string): Promise<unknown> {
  if (isShared(id)) throw new Error("This board came in a picture, so there is no code to draw it from.");
  const parent = parentOf(id);
  if (parent && !canGoDeeper(parent.board)) throw new Error("This is as deep as boards go.");
  const known = runs.get(id);
  // An update looks only at what changed, so it is no redraw.
  if (known?.job.state === "working" && (known.kind !== "update" || isInside(id))) {
    known.kind = "asked";
    return Promise.resolve();
  }
  const asked = working().filter(([, run]) => run.kind === "asked");
  if (asked.length >= MAX_AT_ONCE)
    throw new Error("Three boards are already being drawn. Wait for one to finish.");
  if (asked.some(([other]) => clash(id, other)))
    throw new Error("This repository is already being read. Wait for it to finish.");
  for (const [other, run] of working())
    if (run.kind !== "asked" && (clash(id, other) || other.startsWith(`${id}~`))) cancelJob(other);
  return start(id, "asked");
}

/** Draws a board that nobody asked for yet. Says whether that worked out. */
export function startAhead(id: string): Promise<boolean> {
  const taken = working().some(([other]) => other === id || clash(id, other) || id.startsWith(`${other}~`));
  return taken ? Promise.resolve(true) : start(id, "ahead");
}

/** Brings a board up to date because its code changed. Says whether that worked out. */
export const startUpdate = (id: string, work?: Work) => start(id, "update", work);

export const isUpdating = (root: string) =>
  working().some(([id, run]) => run.kind === "update" && rootId(id) === root);

/** Whether anything of this project is being drawn. */
export const isBusy = (root: string) => working().some(([id]) => rootId(id) === root);

/** The boards being drawn in the background. */
export const drawnAhead = () => working().flatMap(([id, run]) => (run.kind === "ahead" ? id : []));

/** A new drawing of a repository replaces its code and the boards inside it, so nothing else may be using them. */
const clash = (id: string, other: string) =>
  rootId(other) === rootId(id) && (!isInside(id) || !isInside(other));

type Work = (signal: AbortSignal, report: Report) => Promise<void>;

async function start(
  id: string,
  kind: Run["kind"],
  work: Work = (signal, report) => drawBoard(id, signal, report),
) {
  const job: Job = { state: "working", stage: "reading", filesRead: 0, startedAt: Date.now() };
  const run: Run = { job, stop: new AbortController(), kind };
  runs.set(id, run);
  try {
    await work(run.stop.signal, (stage, filesRead) => Object.assign(job, { stage, filesRead }));
    if (runs.get(id) === run) runs.delete(id);
    return true;
  } catch (e) {
    // Nobody is waiting for it, so there is nobody to tell.
    if (run.kind !== "asked" && runs.get(id) === run) runs.delete(id);
    Object.assign(job, { state: "failed", error: errorMessage(e) });
    return run.stop.signal.aborted;
  }
}

async function drawBoard(id: string, signal: AbortSignal, report: Report) {
  if (isInside(id)) await keep(id, await drawInside(id, signal, report), signal);
  else if (isFolder(id)) await keep(id, await drawFolder(id, signal, report), signal);
  else await drawRepository(id, signal, report);
}

/** Once a board is drawn again, drawings of its insides describe old code. */
async function keep(id: string, board: Board, signal: AbortSignal) {
  signal.throwIfAborted();
  await saveBoard(id, board);
  await forgetInside(id);
}

async function drawFolder(id: string, signal: AbortSignal, report: Report) {
  const root = await codeRoot(id);
  return draw({
    root,
    repo: repoOf(id),
    sha: await commitOf(root),
    previous: await loadBoard(id),
    signal,
    report,
  });
}

/** Works from a new copy of the code. The old copy stays until there is a board to go with the new one. */
async function drawRepository(id: string, signal: AbortSignal, report: Report) {
  const repo = repoOf(id);
  const root = newRepoDir(id);
  try {
    report("downloading", 0);
    const sha = await clone(repo, root);
    const board = await draw({ root, repo, sha, previous: await loadBoard(id), signal, report });
    await keep(id, await withChanges(board, root), signal);
    await rm(repoDir(id), { recursive: true, force: true });
    await rename(root, repoDir(id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

/** Adds what was merged last, which the app reads from git. */
const withChanges = async (board: Board, root: string): Promise<Board> => ({
  ...board,
  changes: changesOn(board, await recentCommits(root)),
});

async function drawInside(id: string, signal: AbortSignal, report: Report) {
  const parent = parentOf(id)!;
  const outer = await loadBoard(parent.board);
  const part = outer?.parts.find((p) => p.id === parent.part);
  if (!outer || !part) throw new Error("The board this belongs to has changed. Go back and open it again.");
  return draw({
    root: await codeRoot(id),
    repo: outer.repo,
    sha: outer.sha,
    inside: { outer, part },
    previous: await loadBoard(id),
    signal,
    report,
  });
}
