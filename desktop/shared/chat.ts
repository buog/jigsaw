import type { Attached } from "./attached";
import type { Board, Flow, Group, Part } from "./board";
import { insideId, isInside } from "./board-id";
import type { Difference } from "./explanation";

/** What Claude is about to change. It starts by itself, as it is made in a copy, unless there is something to decide. */
export type Plan = {
  title: string;
  what: string;
  /** The parts it will touch. */
  parts: string[];
  /** What the person has to decide before it is made. */
  decide?: string;
};
/** A question under an answer, with what the person can reply at a click. */
export type NextStep = { question: string; replies: string[] };
/** The steps of a change in plain words, and how many of them are done. They are done in order. */
export type Checklist = { steps: string[]; done: number };
/** Whether a change is made without asking again. Two that touch the same lines are sorted out when they are put into the folder. */
export const startsItself = (plan?: Plan, work?: Work) => !!plan && !plan.decide && work?.state === "planned";
/** The error of a turn that was ended early, by the person or by closing the app. */
export const STOPPED = "Stopped";
/** One question and its answer. */
export type Turn = {
  question: string;
  /** What was sent along with it. */
  files?: Attached[];
  /** The part or inside it was asked about. Without it, the whole project. */
  about?: string;
  answer: string;
  /** What Claude did before it answered, such as the files it read. */
  steps?: string[];
  checklist?: Checklist;
  plan?: Plan;
  /** The copy in which this made a change. The change is shown here. */
  made?: string;
  /** Claude set out to make the change here, and found nothing to do. */
  unchanged?: boolean;
  /** Claude asked to be allowed to run the checks of this project. */
  asksToRun?: boolean;
  /** What Claude offered to show on the board, as the title of a flow. */
  offer?: string;
  /** What Claude needs the person to decide now. */
  next?: NextStep;
  /** What to play on the board: made for this answer, or one it had already. */
  flow?: Flow;
  /** The board that was on screen, which the flow belongs to. */
  place?: Place;
  error?: string;
};
export type Place = { id: string; names: string[] };

/** A change to the code from a chat. Claude makes it in a copy, and it goes into the person's folder once it is done. */
export type Work = {
  /**
   * planned: waits for a yes. making: Claude is at it. ready: done, but it did not fit into the folder yet.
   * stopped: ended early, with some of it done. kept: in the person's folder. undone: not in there, or not any more.
   * committed: in a commit of its own.
   */
  state: "planned" | "making" | "ready" | "stopped" | "kept" | "undone" | "committed";
  /** Its copy. Older changes are in one named after their chat. */
  copy?: string;
  /** The files that did not fit, because the person changed the same lines meanwhile. */
  clash?: string[];
  /** The short name of its commit, and whether that was pushed. */
  commit?: string;
  pushed?: boolean;
  title: string;
  parts: string[];
  /** The board it was asked for on, which has these parts. */
  place: Place;
  /** How the parts were, and how they are with the change. */
  differences: Difference[];
  /** How many files are different. */
  files: number;
  /** How the tests went on this very code. Not there if they were not run on it. */
  tests?: "passed" | "failed";
};

/** A conversation about one project, wherever in it the questions were asked. */
export type Chat = {
  id: string;
  /** When it was last added to. */
  at: string;
  /** What `at` was when the person closed it. Once something is added, it is open again. */
  closed?: string;
  /** What it turned out to be about. Until then it goes by its first question. */
  title?: string;
  /** Claude's own record of it, to carry on from. */
  session?: string;
  /** The same for the changes it made, which happen in a copy. */
  workSession?: string;
  work?: Work;
  /** The changes before that one, which can still be undone or committed. */
  past?: Work[];
  /** Every part it was about, by the id its inside would have. */
  parts?: string[];
  turns: Turn[];
};
export type ChatSummary = {
  id: string;
  at: string;
  closed?: string;
  title: string;
  about?: string;
  parts: string[];
  work?: Work["state"];
};

const CHAT_ID = /^[a-z0-9-]{1,40}$/;
export const isChatId = (id: string) => CHAT_ID.test(id);
export const newChatId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** What is open on a board. The person can also ask about the whole project from there. */
export type Pointed = { part?: Part | null; group?: Group | null; whole?: boolean };
/** What a question is about: the open part or group, or else the inside on screen. */
export const subjectOf = (boardId: string, board: Board, { part, group, whole }: Pointed = {}) =>
  whole ? undefined : (part?.name ?? group?.label ?? (isInside(boardId) ? board.name : undefined));

export const summaryOf = ({ id, at, closed, title, turns, work, parts = [] }: Chat): ChatSummary => ({
  id,
  at,
  closed,
  title: title ?? turns[0].question,
  about: turns[0].about,
  parts: [...new Set([...parts, ...(work?.parts.map((part) => insideId(work.place.id, part)) ?? [])])],
  work: work?.state,
});

type Changes = Pick<Chat, "work" | "past">;
/** The change that was made in a copy, or else the latest one. */
export const workIn = ({ work, past = [] }: Changes, copy?: string) =>
  copy ? [work, ...past].find((one) => one?.copy === copy) : work;
/** A chat's changes with a newer version of one of them. */
export const withWork = ({ work, past }: Changes, now: Work): Changes =>
  work?.copy === now.copy
    ? { work: now, past }
    : { work, past: past?.map((one) => (one.copy === now.copy ? now : one)) };
/** The latest change that is in the folder and not committed. */
export const toCommit = ({ work, past = [] }: Changes) =>
  [...past, work].findLast((one) => one?.state === "kept");
/** A commit of what is in the folder, whoever changed it. Without files, of all of it. */
export type FolderCommit = { message: string; files?: string[] };
/** What the person sees before a change is committed. */
export type CommitPlan = {
  branch: string;
  message: string;
  /** None if all of it was committed already. */
  files: string[];
  /** Those with other work in them that cannot be told apart from this change. They can only be committed whole. */
  mixed: string[];
  /** Those that may hold a password or key. Only there when everything in the folder can be picked from. */
  secret?: string[];
  /** Where it can be pushed to, such as "origin/main", and how many commits before it would go along. */
  to?: string;
  earlier: number;
  /** The project checks commits or pushes with programs of its own, which Jigsaw does not run. */
  skipsChecks: boolean;
};

/** Whether what is asked in a chat now goes on with its change, instead of starting something. */
export const goesOn = (work?: Work) => work?.state === "ready" || work?.state === "stopped";

const DAY_MS = 24 * 60 * 60_000;
/** Whether a chat still wants attention. The rest is found on its parts, and by searching. */
export function isOpen({ at, closed, work }: Pick<ChatSummary, "at" | "closed" | "work">, now = Date.now()) {
  if (work === "making") return true;
  if (closed === at || work === "committed" || work === "undone") return false;
  return now - Date.parse(at) < (work ? 7 : 1) * DAY_MS;
}
