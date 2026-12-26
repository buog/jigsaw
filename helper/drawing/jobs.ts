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
const jobs = new Map<string, Job>();

export const getJob = (id: string) => jobs.get(id);

/** Ids of the parts of this board whose insides are being drawn. */
export const drawingInside = (id: string) =>
  [...jobs].flatMap(([other, job]) => {
    const parent = parentOf(other);
    return job.state === "working" && parent?.board === id ? parent.part : [];
  });

/** A failed redraw should not hide the board that is still there. */
export function dismissFailure(id: string) {
  if (jobs.get(id)?.state === "failed") jobs.delete(id);
}

/** Whether this project, or anything inside it, is being drawn. */
export const isBeingRead = (id: string) =>
  [...jobs].some(([other, job]) => job.state === "working" && rootId(other) === rootId(id));

/** Forgets failures of a project that is going away. */
export function forgetJobs(id: string) {
  for (const other of jobs.keys()) if (rootId(other) === rootId(id)) jobs.delete(other);
}

/** Starts drawing in the background. Does nothing if this board is already being drawn. */
export function startJob(id: string) {
  const parent = parentOf(id);
  if (parent && !canGoDeeper(parent.board)) throw new Error("This is as deep as boards go.");
  const working = [...jobs].filter(([, job]) => job.state === "working").map(([other]) => other);
  if (working.includes(id)) return;
  if (working.length >= MAX_AT_ONCE)
    throw new Error("Three boards are already being drawn. Wait for one to finish.");
  // A new drawing of a repository replaces its code and the boards inside it, so nothing else may be using them.
  const clash = working.some((other) => rootId(other) === rootId(id) && (!isInside(id) || !isInside(other)));
  if (clash) throw new Error("This repository is already being read. Wait for it to finish.");

  const job: Job = { state: "working", stage: "reading", filesRead: 0, startedAt: Date.now() };
  jobs.set(id, job);
  void run(id, (stage, filesRead) => Object.assign(job, { stage, filesRead })).then(
    () => jobs.delete(id),
    (e) => Object.assign(job, { state: "failed", error: errorMessage(e) }),
  );
}

async function run(id: string, report: Report) {
  if (isInside(id)) await keep(id, await drawInside(id, report));
  else if (isFolder(id)) await keep(id, await drawFolder(id, report));
  else await drawRepository(id, report);
}

/** Once a board is drawn again, drawings of its insides describe old code. */
async function keep(id: string, board: Board) {
  await saveBoard(id, board);
  await forgetInside(id);
}

async function drawFolder(id: string, report: Report) {
  const root = await codeRoot(id);
  return draw({ root, repo: repoOf(id), sha: await commitOf(root), report });
}

/** Works from a new copy of the code. The old copy stays until there is a board to go with the new one. */
async function drawRepository(id: string, report: Report) {
  const repo = repoOf(id);
  const root = newRepoDir(id);
  try {
    report("downloading", 0);
    const sha = await clone(repo, root);
    await keep(id, await draw({ root, repo, sha, report }));
    await rm(repoDir(id), { recursive: true, force: true });
    await rename(root, repoDir(id));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function drawInside(id: string, report: Report) {
  const parent = parentOf(id)!;
  const outer = await loadBoard(parent.board);
  const part = outer?.parts.find((p) => p.id === parent.part);
  if (!outer || !part) throw new Error("The board this belongs to has changed. Go back and open it again.");
  return draw({
    root: await codeRoot(id),
    repo: outer.repo,
    sha: outer.sha,
    inside: { outer, part },
    report,
  });
}
