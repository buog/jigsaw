import type { Board } from "../../shared/board";
import { insideId, parentOf, rootId } from "../../shared/board-id";
import { canLookInside } from "../../shared/inside";
import { drawnInside, loadBoard } from "../storage/boards";
import { loadSettings } from "../storage/settings";
import { cancelJob, drawnAhead, getJob, startAhead } from "./jobs";

/** Few enough to leave the computer, and a person's Claude plan, room for what they ask for. */
const MAX_AT_ONCE = 2;
/** Then something is wrong that the next one would run into as well, such as a plan that is used up. */
const MAX_FAILURES = 2;

let waiting: string[] = [];
let failures = 0;
let onScreen = "";
/** Boards that failed or that a person stopped. They are drawn only when asked for. */
const leftAlone = new Set<string>();
/** Projects drawn since the app was opened. Their parts are all drawn, wherever the person goes meanwhile. */
const justDrawn = new Set<string>();

/**
 * Draws the insides of the board on screen, so that looking inside need not wait, and then those of the other parts of
 * its project. Only the first level is finished this way. Anything deeper is drawn while someone is there.
 */
export async function drawAhead(id: string) {
  onScreen = id;
  const [here, project] = await Promise.all([undrawnInside(id), undrawnInside(rootId(id))]);
  // Meanwhile the person may have gone elsewhere, or turned this off.
  if (onScreen !== id) return;
  const others = waiting.filter((other) => justDrawn.has(parentOf(other)!.board));
  waiting = [...new Set([...here, ...project, ...others])];
  failures = 0;
  next();
}

/** Goes on with the parts of a project once its own board is there, even if the person is looking at something else. */
export async function drawPartsOf(root: string) {
  if (!(await loadSettings()).drawAhead) return;
  const parts = await undrawnInside(root);
  if (!parts.length) return;
  justDrawn.add(root);
  waiting = [...new Set([...waiting, ...parts])];
  failures = 0;
  next();
}

/** The insides of a board that are worth drawing and not there yet. */
async function undrawnInside(id: string) {
  const [board, drawn] = await Promise.all([loadBoard(id), drawnInside(id)]);
  return (board ? mostSeen(board) : [])
    .filter((part) => canLookInside(id, part) && !drawn.includes(part.id))
    .map((part) => insideId(id, part.id));
}

/** Picks up what an update kept from being drawn. */
export function carryOnAhead(root: string) {
  if (onScreen && rootId(onScreen) === root) void drawAhead(onScreen);
}

export function stopAhead() {
  onScreen = "";
  waiting = [];
  justDrawn.clear();
  drawnAhead().forEach(cancelJob);
}

/** Stops one drawing for good, or everything of a project that is going away. */
export function leaveAlone(id: string) {
  leftAlone.add(id);
  waiting = waiting.filter((other) => other !== id);
}
export function forgetAhead(id: string) {
  justDrawn.delete(rootId(id));
  waiting = waiting.filter((other) => rootId(other) !== rootId(id));
}

export const isDrawingAhead = () => waiting.length > 0 || drawnAhead().length > 0;

function next() {
  while (waiting.length && drawnAhead().length < MAX_AT_ONCE) {
    const id = waiting.shift()!;
    if (leftAlone.has(id) || getJob(id)) continue;
    void startAhead(id).then((worked) => {
      failures = worked ? 0 : failures + 1;
      if (!worked) leftAlone.add(id);
      if (failures >= MAX_FAILURES) waiting = [];
      next();
    });
  }
}

/** The parts that the flows pass through most come first. People see those, so they open those. */
function mostSeen(board: Board) {
  const steps = board.flows.flatMap((flow) => flow.steps);
  const seen = (id: string) => steps.filter((step) => step.focus.includes(id)).length;
  return board.parts.toSorted((a, b) => seen(b.id) - seen(a.id));
}
