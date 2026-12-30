import type { Board, Flow, Job } from "./board";
import type { News } from "./changes";
import type { Explained, FlowPair } from "./explanation";
import type { Chat, ChatSummary, Checklist, Plan, Turn, Work } from "./chat";
import type { Account, Settings, Setup } from "./settings";
import type { PartTables } from "./tables";

/** Everything the window can ask the helper program to do, with what it gets back. */
export type Commands = {
  list: { input: Record<string, never>; output: BoardSummary[] };
  /** Opens a GitHub repository and returns its id. */
  open: { input: { repo: string }; output: string };
  /** The same for a folder on this computer. */
  openFolder: { input: { path: string }; output: string };
  /** Forgets a project, its boards and its chats. A person's own folder is left alone. */
  remove: { input: { board: string }; output: null };
  draw: { input: { board: string; again?: boolean }; output: null };
  /** Stops a drawing. A board that was being redrawn stays as it was. */
  cancel: { input: { board: string }; output: null };
  /** The board on screen. Its insides are drawn in the background, or no longer if `on` is false. */
  ahead: { input: { board: string; on: boolean }; output: null };
  /**
   * The branch, what was merged lately and whether there is newer code. If `follow` is true, also starts bringing the
   * board up to date. Null if it cannot be told.
   */
  news: { input: { board: string; follow: boolean }; output: News | "no git" | null };
  /** Makes the person's folder a git repository, with a first commit. */
  startGit: { input: { board: string }; output: null };
  /** What a change made different on this board, in words. Asks Claude the first time. */
  explain: { input: { board: string; sha: string }; output: Explained };
  /** How something went before a change and how it goes since, to watch on the board. Made by Claude the first time. */
  flowPair: { input: { board: string; sha: string }; output: FlowPair };
  /** The code of a change, without private files and those that cannot matter to a board. */
  changedCode: { input: { board: string; sha: string }; output: string };
  /** Pulls newer code into the person's folder if there is any, and brings the board up to date. */
  catchUp: { input: { board: string }; output: null };
  progress: { input: { board: string }; output: Progress };
  status: { input: { board: string }; output: BoardStatus };
  /** Opens a change on GitHub: its pull request, its commit, or all commits after `since`. */
  openChange: { input: { board: string; sha: string; pr?: number; since?: string }; output: null };
  /** The text of one file. */
  file: { input: { board: string; path: string }; output: string };
  /** The tables behind a part. Null if the code does not define them in SQL. */
  tables: { input: { board: string; part: string }; output: PartTables | null };
  /** Opens a file in the person's own code editor. */
  edit: { input: { board: string; path: string; line: number }; output: null };
  /** The chats about the project of a board, newest first. */
  chats: { input: { board: string }; output: ChatSummary[] };
  chat: { input: { board: string; chat: string }; output: Chat };
  /** Asks in a chat, about a part or the whole board. A chat that does not exist yet is started. */
  ask: { input: Question; output: Turn };
  /** The code a chat changed, as git prints it. */
  workCode: { input: { board: string; chat: string }; output: string };
  /** Puts the change of a chat into the person's folder, or takes it out again. */
  settle: { input: { board: string; chat: string; keep: boolean }; output: Settled };
  stop: { input: { request: number }; output: null };
  settings: { input: Record<string, never>; output: Settings };
  /** Changes some settings and returns them all. */
  saveSettings: { input: Partial<Settings>; output: Settings };
  /** The Claude account in use. Null if Claude Code cannot say. */
  account: { input: Record<string, never>; output: Account | null };
  setup: { input: Record<string, never>; output: Setup };
  installClaude: { input: Record<string, never>; output: null };
  /** Opens the browser, and ends when the person has signed in there. */
  signIn: { input: Record<string, never>; output: null };
  /** The last characters of the API key, or null without one. */
  apiKey: { input: Record<string, never>; output: string | null };
  /** Checks and keeps a key, or removes it. */
  saveApiKey: { input: { key: string | null }; output: string | null };
};
export type Command = keyof Commands;
export type Input<C extends Command> = Commands[C]["input"];
export type Output<C extends Command> = Commands[C]["output"];

export type Request = { [C in Command]: { id: number; command: C; input: Input<C> } }[Command];
export type Reply =
  { id: number; event: AskEvent } | { id: number; data: unknown } | { id: number; error: string };

export type BoardSummary = {
  id: string;
  repo: string;
  name: string;
  summary: string;
  madeAt: string;
  /** Where it is, if it is a folder on this computer. */
  folder: string | null;
};
/** A board, and the part of it that was opened. */
export type OuterBoard = { board: Board; part: string };
/** How a drawing is going. No job and drawn means it is finished. */
export type Progress = { job?: Job; drawn: boolean };
export type BoardStatus = {
  /** Set while the board is being drawn, and after that failed. A redraw keeps the old board beside it. */
  job?: Job;
  board?: Board | null;
  /** Parts whose insides are already drawn. */
  drawnInside?: string[];
  /** Parts whose insides are being drawn right now. */
  drawingInside?: string[];
  /** Whether more insides are being drawn in the background. */
  drawingAhead?: boolean;
  /** The boards this one is inside of, nearest first. */
  outer?: OuterBoard[];
};

export type Question = {
  board: string;
  chat: string;
  question: string;
  part?: string;
  /** Has the planned change made. "again" starts over from the code as it is now. */
  make?: true | "again";
};
/** The files in which the person changed the same lines since. Nothing was done then. */
export type Settled = { work: Work; clash?: string[] };

/** What streams back while Claude answers. */
export type AskEvent =
  | { type: "session"; id: string }
  /** Something Claude did, and the file it changed. */
  | { type: "progress"; text: string; file?: string }
  /** The steps of the change, each time one is done. */
  | { type: "checklist"; checklist: Checklist }
  | { type: "highlight"; parts: string[] }
  /** What the chat is called from now on. */
  | { type: "title"; title: string }
  | { type: "plan"; plan: Plan }
  /** Where the change of the chat stands. */
  | { type: "work"; work: Work }
  /** Asks whether to show this. Without a flow, one has to be made first. */
  | { type: "offer"; title: string; flow?: Flow }
  /** Plays this now. */
  | { type: "flow"; flow: Flow }
  | { type: "text"; text: string }
  | { type: "error"; message: string };
