import type { Board, Flow, Part } from "./board";
import { insideId, isInside } from "./board-id";
import type { Difference } from "./explanation";

/** What Claude wants to change, for the person to agree to first. */
export type Plan = {
  title: string;
  what: string;
  /** The parts it will touch. */
  parts: string[];
  /** Set for something so small that nobody needs to agree to it. It can still be undone. */
  small?: boolean;
};
/** The steps of a change in plain words, and how many of them are done. They are done in order. */
export type Checklist = { steps: string[]; done: number };
/** One question and its answer. */
export type Turn = {
  question: string;
  /** The part or inside it was asked about. Without it, the whole project. */
  about?: string;
  answer: string;
  /** What Claude did before it answered, such as the files it read. */
  steps?: string[];
  checklist?: Checklist;
  plan?: Plan;
  /** What Claude offered to show on the board, as the title of a flow. */
  offer?: string;
  /** What to play on the board: made for this answer, or one it had already. */
  flow?: Flow;
  /** The board that was on screen, which the flow belongs to. */
  place?: Place;
  error?: string;
};
export type Place = { id: string; names: string[] };

/** A change to the code that a chat is about. Until it is kept, it only exists in a copy. */
export type Work = {
  /**
   * planned: waits for a yes. making: Claude is at it. ready: waits to be kept or undone. stopped: ended early, with
   * some of it done. kept: in the person's folder. undone: not in there, or not any more.
   */
  state: "planned" | "making" | "ready" | "stopped" | "kept" | "undone";
  title: string;
  parts: string[];
  /** The board it was asked for on, which has these parts. */
  place: Place;
  /** How the parts were, and how they are with the change. */
  differences: Difference[];
  /** How many files are different. */
  files: number;
};

/** A conversation about one project, wherever in it the questions were asked. */
export type Chat = {
  id: string;
  /** When it was last added to. */
  at: string;
  /** What it turned out to be about. Until then it goes by its first question. */
  title?: string;
  /** Claude's own record of it, to carry on from. */
  session?: string;
  /** The same for the changes it made, which happen in a copy. */
  workSession?: string;
  work?: Work;
  /** Every part it was about, by the id its inside would have. */
  parts?: string[];
  turns: Turn[];
};
export type ChatSummary = {
  id: string;
  at: string;
  title: string;
  about?: string;
  parts: string[];
  work?: Work["state"];
};

const CHAT_ID = /^[a-z0-9-]{1,40}$/;
export const isChatId = (id: string) => CHAT_ID.test(id);
export const newChatId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** What a question is about: the open part, or else the inside on screen. */
export const subjectOf = (boardId: string, board: Board, part?: Part | null) =>
  part?.name ?? (isInside(boardId) ? board.name : undefined);

export const summaryOf = ({ id, at, title, turns, work, parts = [] }: Chat): ChatSummary => ({
  id,
  at,
  title: title ?? turns[0].question,
  about: turns[0].about,
  parts: [...new Set([...parts, ...(work?.parts.map((part) => insideId(work.place.id, part)) ?? [])])],
  work: work?.state,
});

/** Whether what is asked in a chat now goes on with its change, instead of starting something. */
export const goesOn = (work?: Work) => work?.state === "ready" || work?.state === "stopped";

const DAY_MS = 24 * 60 * 60_000;
/** Whether a chat still wants attention. The rest is found on its parts, and by searching. */
export function isOpen({ at, work }: Pick<ChatSummary, "at" | "work">, now = Date.now()) {
  if (work === "making") return true;
  if (work === "kept" || work === "undone") return false;
  return now - Date.parse(at) < (work ? 7 : 1) * DAY_MS;
}
