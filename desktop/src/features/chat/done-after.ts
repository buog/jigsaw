import type { Turn, Work } from "@shared/chat";
import { MAKE_IT } from "./make-it";

const DONE: Work["state"][] = ["kept", "undone", "committed"];

/** The finished changes to show below a turn: those it was the last to work on. Without files, nothing came of one. */
export const doneAfter = (turns: Turn[], at: number, changes: Work[]) =>
  changes.filter((work) => work.files > 0 && DONE.includes(work.state) && madeAt(turns, work) === at);

function madeAt(turns: Turn[], { copy }: Work) {
  // Older chats do not say which turn it was. They have only one change.
  const made = turns.findLastIndex((turn) => (copy ? turn.made === copy : turn.question === MAKE_IT));
  return made < 0 ? turns.length - 1 : made;
}
