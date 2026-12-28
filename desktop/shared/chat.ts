import type { Board, Flow, Part } from "./board";
import { isInside } from "./board-id";

/** One question and its answer. */
export type Turn = {
  question: string;
  /** The part or inside it was asked about. Without it, the whole project. */
  about?: string;
  answer: string;
  /** What Claude offered to show on the board, as the title of a flow. */
  offer?: string;
  /** What to play on the board: made for this answer, or one it had already. */
  flow?: Flow;
  /** The board that was on screen, which the flow belongs to. */
  place?: { id: string; names: string[] };
  error?: string;
};
/** A conversation about one project, wherever in it the questions were asked. */
export type Chat = {
  id: string;
  /** When it was last added to. */
  at: string;
  /** Claude's own record of it, to carry on from. */
  session?: string;
  turns: Turn[];
};
export type ChatSummary = { id: string; at: string; title: string; about?: string };

const CHAT_ID = /^[a-z0-9-]{1,40}$/;
export const isChatId = (id: string) => CHAT_ID.test(id);
export const newChatId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** What a question is about: the open part, or else the inside on screen. */
export const subjectOf = (boardId: string, board: Board, part?: Part | null) =>
  part?.name ?? (isInside(boardId) ? board.name : undefined);

export const summaryOf = ({ id, at, turns }: Chat): ChatSummary => ({
  id,
  at,
  title: turns[0].question,
  about: turns[0].about,
});
