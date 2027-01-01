import type { AttachedFile } from "./attached";
import type { Board, Flow, Job } from "./board";
import type { Branches, News } from "./changes";
import type { FileDiff } from "./diff";
import type { DrawnParts } from "./drawn-parts";
import type { Explained, FlowPair } from "./explanation";
import type {
  Chat,
  ChatSummary,
  Checklist,
  CommitPlan,
  FolderCommit,
  NextStep,
  Plan,
  Turn,
  Work,
} from "./chat";
import type { Shared } from "./shared-board";
import type { Account, Settings, Setup } from "./settings";
import type { PartTables } from "./tables";

/** Everything the window can ask the helper program to do, with what it gets back. */
export type Commands = {
  list: { input: Record<string, never>; output: BoardSummary[] };
  /** Opens a GitHub repository and returns its id. */
  open: { input: { repo: string }; output: string };
  /** The same for a folder on this computer. */
  openFolder: { input: { path: string }; output: string };
  /** A board and all that is drawn inside it, without any code, to put in a picture. */
  share: { input: { board: string }; output: Shared };
  /** Opens the boards from such a picture as a project, and returns its id. */
  openShared: { input: { shared: unknown }; output: string };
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
  branches: { input: { board: string }; output: Branches };
  /** Puts the person's folder on another branch. The board follows with the next news. */
  switchBranch: { input: { board: string; branch: string }; output: null };
  progress: { input: { board: string }; output: Progress };
  status: { input: { board: string }; output: BoardStatus };
  /** The parts of every board of the project that is drawn, to find one. */
  parts: { input: { board: string }; output: DrawnParts[] };
  /** Opens a change on GitHub: its pull request, its commit, or all commits after `since`. */
  openChange: { input: { board: string; sha: string; pr?: number; since?: string }; output: null };
  /** The paths of all files, without private and ignored ones, to point at one in a message. */
  files: { input: { board: string }; output: string[] };
  /** The text of one file. */
  file: { input: { board: string; path: string }; output: string };
  /** The tables behind a part. Null if the code does not define them in SQL. */
  tables: { input: { board: string; part: string }; output: PartTables | null };
  /** Opens a file in the person's own code editor. */
  edit: { input: { board: string; path: string; line: number }; output: null };
  /** Opens a page on the web in the person's browser. */
  openLink: { input: { url: string }; output: null };
  /** The chats about the project of a board, newest first. */
  chats: { input: { board: string }; output: ChatSummary[] };
  chat: { input: { board: string; chat: string }; output: Chat };
  /** Takes a chat off the open ones. Nothing in it is lost, and a new message opens it again. */
  closeChat: { input: { board: string; chat: string }; output: null };
  /** A picture or file that was sent in a chat. */
  attached: { input: { board: string; chat: string; id: string }; output: AttachedFile };
  /** Asks in a chat, about a part or the whole board. A chat that does not exist yet is started. */
  ask: { input: Question; output: Turn };
  /** The code of a change from a chat, as git prints it. */
  workCode: { input: WhichChange; output: string };
  /** Puts a change into the person's folder, or takes it out again. */
  settle: { input: WhichChange & { keep: boolean }; output: Settled };
  /** What a commit of a change would hold. */
  commitPlan: { input: WhichChange; output: CommitPlan };
  /** Commits a change by itself, but the files in `whole` with everything in them, and pushes the branch if asked to. `problem` is why it was not pushed. */
  commit: {
    input: WhichChange & { message: string; push: boolean; whole: string[] };
    output: { work: Work; problem?: string };
  };
  /** What could be committed of everything in the folder, whoever changed it. */
  folderPlan: { input: { board: string }; output: CommitPlan };
  /** Commits these files whole. Gives the changes of the chat that are committed with it. */
  commitFolder: {
    input: { board: string; chat: string; message: string; push: boolean; files: string[] };
    output: { works: Work[]; problem?: string };
  };
  /** Pushes the branch a change was committed on. */
  push: { input: WhichChange; output: Work };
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
  /** There is a saved board, but it cannot be read. */
  damaged?: boolean;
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
  files?: AttachedFile[];
  part?: string;
  group?: string;
  /** Not about what is on screen in particular. */
  whole?: boolean;
  /** Has the planned change made. "again" starts over from the code as it is now. */
  make?: true | "again";
  /** Sent while Claude was at work, which stopped for it. */
  cut?: boolean;
};
/** A change from a chat: the one in this copy, or else the latest. */
export type WhichChange = { board: string; chat: string; copy?: string };
/** The files in which the person changed the same lines since. Nothing was done then. */
export type Settled = { work: Work; clash?: string[] };

/** What streams back while Claude answers. */
export type AskEvent =
  | { type: "session"; id: string }
  /** Something Claude did, and the file it changed. */
  | { type: "progress"; text: string; file?: string }
  /** The lines it just changed in one file, to follow along with. */
  | { type: "edit"; edit: FileDiff }
  /** The steps of the change, each time one is done. */
  | { type: "checklist"; checklist: Checklist }
  | { type: "highlight"; parts: string[] }
  /** What the chat is called from now on. */
  | { type: "title"; title: string }
  | { type: "plan"; plan: Plan }
  /** Where the change of the chat stands, and those before it. */
  | { type: "work"; work: Work; past?: Work[] }
  /** Opens what a commit of this change would hold, or one of what is in the folder. */
  | { type: "commit"; copy?: string; folder?: FolderCommit }
  /** Asks whether to show this. Without a flow, one has to be made first. */
  | { type: "offer"; title: string; flow?: Flow }
  /** Asks what to do next, with replies to click. */
  | { type: "next"; next: NextStep }
  /** Asks the person to let Claude run the checks of this project. */
  | { type: "allow" }
  /** Plays this now. */
  | { type: "flow"; flow: Flow }
  | { type: "text"; text: string }
  /** How many tokens Claude has written so far for this answer, without those it read. */
  | { type: "tokens"; written: number }
  | { type: "error"; message: string };
