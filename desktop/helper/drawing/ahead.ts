import type { Board } from "../../shared/board";
import { insideId, rootId } from "../../shared/board-id";
import { canLookInside } from "../../shared/inside";
import { drawnInside, loadBoard } from "../storage/boards";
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

/** Draws the insides of the board on screen, so that looking inside need not wait. Going elsewhere changes what is next. */
export async function drawAhead(id: string) {
  onScreen = id;
  const [board, drawn] = await Promise.all([loadBoard(id), drawnInside(id)]);
  // Meanwhile the person may have gone elsewhere, or turned this off.
  if (onScreen !== id) return;
  waiting = (board ? mostSeen(board) : [])
    .filter((part) => canLookInside(id, part) && !drawn.includes(part.id))
    .map((part) => insideId(id, part.id));
  failures = 0;
  next();
}

/** Picks up what an update kept from being drawn. */
export function carryOnAhead(root: string) {
  if (onScreen && rootId(onScreen) === root) void drawAhead(onScreen);
}

export function stopAhead() {
  onScreen = "";
  waiting = [];
  drawnAhead().forEach(cancelJob);
}

/** Stops one drawing for good, or everything of a project that is going away. */
export function leaveAlone(id: string) {
  leftAlone.add(id);
  waiting = waiting.filter((other) => other !== id);
}
export function forgetAhead(id: string) {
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
