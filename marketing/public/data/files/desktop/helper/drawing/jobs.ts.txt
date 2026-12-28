import { rename, rm } from "node:fs/promises";
import type { Board, Job, Stage } from "../../shared/board";
import { canGoDeeper, isFolder, isInside, parentOf, repoOf, rootId } from "../../shared/board-id";
import { errorMessage } from "../../shared/errors";
import { forgetInside, loadBoard, saveBoard } from "../storage/boards";
import { codeRoot, commitOf } from "../storage/folders";
import { newRepoDir, repoDir } from "../storage/paths";
import { clone } from "../storage/repository";
import { draw } from "./draw";

const MAX_AT_ONCE = 3;
type Report = (stage: Stage, filesRead: number) => void;
type Run = {
  job: Job;
  stop: AbortController;
  /** Started by the app, for later. It gives way to anything a person asks for. */
  ahead: boolean;
};
const runs = new Map<string, Run>();

export const getJob = (id: string) => runs.get(id)?.job;

const working = () => [...runs].filter(([, run]) => run.job.state === "working");

/** Ids of the parts of this board whose insides a person is having drawn. */
export const drawingInside = (id: string) =>
  working().flatMap(([other, run]) => {
    const parent = parentOf(other);
    return !run.ahead && parent?.board === id ? parent.part : [];
  });

/** A failed redraw should not hide the board that is still there. */
export function dismissFailure(id: string) {
  if (getJob(id)?.state === "failed") runs.delete(id);
}

/** Whether a person is having this project, or anything inside it, drawn. */
export const isBeingRead = (id: string) =>
  working().some(([other, run]) => !run.ahead && rootId(other) === rootId(id));

/** Forgets failures of a project that is going away, and stops what is drawn of it in the background. */
export function forgetJobs(id: string) {
  for (const other of [...runs.keys()]) if (rootId(other) === rootId(id)) cancelJob(other);
}

/** Stops a drawing and leaves everything as it was. */
export function cancelJob(id: string) {
  runs.get(id)?.stop.abort();
  runs.delete(id);
}

/** Starts drawing because a person asked. Does nothing if this board is already being drawn. */
export function startJob(id: string) {
  const parent = parentOf(id);
  if (parent && !canGoDeeper(parent.board)) throw new Error("This is as deep as boards go.");
  const known = runs.get(id);
  if (known?.job.state === "working") {
    known.ahead = false;
    return;
  }
  const asked = working().filter(([, run]) => !run.ahead);
  if (asked.length >= MAX_AT_ONCE)
    throw new Error("Three boards are already being drawn. Wait for one to finish.");
  if (asked.some(([other]) => clash(id, other)))
    throw new Error("This repository is already being read. Wait for it to finish.");
  for (const [other, run] of working())
    if (run.ahead && (clash(id, other) || other.startsWith(`${id}~`))) cancelJob(other);
  void start(id, false);
}

/** Draws a board that nobody asked for yet. Says whether that worked out. */
export function startAhead(id: string): Promise<boolean> {
  const taken = working().some(([other]) => other === id || clash(id, other) || id.startsWith(`${other}~`));
  return taken ? Promise.resolve(true) : start(id, true);
}

/** The boards being drawn in the background. */
export const drawnAhead = () => working().flatMap(([id, run]) => (run.ahead ? id : []));

/** A new drawing of a repository replaces its code and the boards inside it, so nothing else may be using them. */
const clash = (id: string, other: string) =>
  rootId(other) === rootId(id) && (!isInside(id) || !isInside(other));

async function start(id: string, ahead: boolean) {
  const job: Job = { state: "working", stage: "reading", filesRead: 0, startedAt: Date.now() };
  const run: Run = { job, stop: new AbortController(), ahead };
  runs.set(id, run);
  try {
    await drawBoard(id, run.stop.signal, (stage, filesRead) => Object.assign(job, { stage, filesRead }));
    if (runs.get(id) === run) runs.delete(id);
    return true;
  } catch (e) {
    // Nobody is waiting for it, so there is nobody to tell.
    if (run.ahead && runs.get(id) === run) runs.delete(id);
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
    await keep(id, await draw({ root, repo, sha, previous: await loadBoard(id), signal, report }), signal);
    await rm(repoDir(id), { recursive: true, force: true });
    await rename(root, repoDir(id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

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
