import type { AttachedFile } from "@shared/attached";
import type { Board, Flow, Group, Part } from "@shared/board";
import {
  startsItself,
  goesOn,
  newChatId,
  STOPPED,
  subjectOf,
  withWork,
  type ChatSummary,
  type FolderCommit,
  type Turn,
  type Work,
} from "@shared/chat";
import type { FileDiff } from "@shared/diff";
import { errorMessage } from "@shared/errors";
import type { AskEvent, Question } from "@shared/protocol";
import { call, streamAnswer } from "@/lib/helper";
import { notify } from "@/lib/notify";
import { MAKE_IT } from "./make-it";
import { together, type Waiting } from "./waiting";

/** What a question can be about: the board on screen, with the part that is open on it. */
export type OnScreen = {
  id: string;
  board: Board;
  part: Part | null;
  group: Group | null;
  /** Points at the parts an answer is about. */
  highlight(parts: string[]): void;
  /** Shows what the change of a chat makes different. */
  compare(change: string, parts: string[]): void;
  /** Plays a flow. False if it no longer fits the board. */
  showFlow(flow: Flow): boolean;
  /** Lets go of everything that stands out. */
  showBoard(): void;
};
/** A turn, with what Claude is doing, since when, the tokens it wrote and the edits it made while it works on it. */
export type LiveTurn = Turn & { doing?: string; startedAt?: number; tokens?: number; edits?: FileDiff[] };
/** What was typed and added but not sent. */
export type Draft = { text: string; files: AttachedFile[] };
export type OpenChat = {
  turns: LiveTurn[];
  busy: boolean;
  /** Stopped by the person. It looks so at once, and what is sent now goes out when Claude has let go. */
  stopping?: boolean;
  /** Sent while Claude was at work, which is stopping for them. */
  waiting: Waiting[];
  title?: string;
  work?: Work;
  past?: Work[];
};
export type ChatsState = {
  chats: Record<string, OpenChat>;
  /** Null when no chat is open. What is typed then starts a new one. */
  openId: string | null;
  /** Every chat of the project, newest first. */
  all: ChatSummary[];
  /** The name of what is open on the board, which messages are about. */
  subject?: string;
  /** Set when they are about the whole project instead, until something else is opened. */
  whole: boolean;
  committing?: Committing;
};
/** The commit that is being looked at: of a change, or of what is in the folder. */
export type Committing = { id: string; copy?: string; folder?: FolderCommit };

const NO_PARTS: Part[] = [];
const NO_DRAFT: Draft = { text: "", files: [] };
const EMPTY: OpenChat = { turns: [], busy: false, waiting: [] };

/** The chats of one project. They live as long as the app, so Claude goes on while the person is somewhere else. */
export function createChats(project: string) {
  let state: ChatsState = { chats: {}, openId: null, all: [], whole: false };
  let screen: OnScreen | null = null;
  /** What was open on it, to see when that is something else. */
  let seenAt: string | undefined;
  const listeners = new Set<() => void>();
  const stops = new Map<string, () => void>();
  /** By chat. */
  const drafts = new Map<string | null, Draft>();
  const draft = () => drafts.get(state.openId) ?? NO_DRAFT;

  function set(to: Partial<ChatsState>) {
    state = { ...state, ...to };
    listeners.forEach((listen) => listen());
  }
  function change(id: string, to: (chat: OpenChat) => Partial<OpenChat>) {
    const chat = state.chats[id] ?? EMPTY;
    set({ chats: { ...state.chats, [id]: { ...chat, ...to(chat) } } });
  }
  const changeLast = (id: string, to: (turn: LiveTurn) => LiveTurn) =>
    change(id, ({ turns }) => ({ turns: turns.map((t, i) => (i === turns.length - 1 ? to(t) : t)) }));

  const refresh = async () => set({ all: await call("chats", { board: project }) });

  /** Whether a board is on screen on which something of this chat can be shown. */
  const shows = (id: string, board: string) => state.openId === id && screen?.id === board;

  function showWork(id: string) {
    const work = state.chats[id]?.work;
    if (!work || !shows(id, work.place.id)) return;
    if (work.state === "ready" || work.state === "kept")
      screen!.compare(
        chatChange(id),
        work.differences.length ? work.differences.map((d) => d.part) : work.parts,
      );
    else if (work.state === "planned") screen!.highlight(work.parts);
  }

  async function open(id: string | null) {
    // What a change made different belongs to its chat, so it goes with it.
    if (state.openId && state.openId !== id && state.chats[state.openId]?.work) screen?.showBoard();
    if (id && !state.chats[id]) {
      const { turns, title, work, past } = await call("chat", { board: project, chat: id });
      change(id, () => ({ turns, title, work, past }));
    }
    set({ openId: id });
    if (id) showWork(id);
  }

  function ask(question: string, { make, files }: Pick<Question, "make"> & { files?: AttachedFile[] } = {}) {
    if (!screen) return;
    // Sent now, so it must not wait in the box of a new chat.
    if (!make) drafts.delete(state.openId);
    const { id: board, part, group } = screen;
    const { whole } = state;
    const id = state.openId ?? newChatId();
    const about = make ? undefined : subjectOf(board, screen.board, { part, group, whole });
    const message = {
      question,
      files: files?.length ? files : undefined,
      about,
      part: whole ? undefined : part?.id,
      group: whole ? undefined : group?.id,
      whole: whole || undefined,
      board,
    };
    if (state.chats[id]?.busy || state.chats[id]?.stopping) {
      change(id, ({ waiting }) => ({ waiting: [...waiting, message] }));
      // Claude looks at it now, and then goes on with what it was at.
      return stops.get(id)?.();
    }
    set({ openId: id });
    void send(id, message, { make });
  }

  async function send(
    id: string,
    { about, board, ...sent }: Waiting,
    { make, cut }: Pick<Question, "make" | "cut"> = {},
  ) {
    const { question, files } = sent;
    const making = !!make || goesOn(state.chats[id]?.work);
    change(id, ({ turns }) => ({
      busy: true,
      turns: [
        ...turns,
        {
          question,
          files,
          about,
          answer: "",
          startedAt: Date.now(),
          doing: cut ? "Reading your message" : making ? "Getting a copy ready" : "Reading the code",
        },
      ],
    }));
    let lit = "";
    function receive(event: AskEvent) {
      // Where its change stands still matters.
      if (state.chats[id].stopping && event.type !== "work") return;
      if (event.type === "progress")
        changeLast(id, (t) => ({
          ...t,
          doing: event.text,
          steps: [...new Set([...(t.steps ?? []), event.text])],
        }));
      if (event.type === "edit") changeLast(id, (t) => ({ ...t, edits: [...(t.edits ?? []), event.edit] }));
      // What it did last belongs to the step before.
      if (event.type === "checklist")
        changeLast(id, (t) => ({ ...t, checklist: event.checklist, doing: undefined }));
      if (event.type === "text")
        changeLast(id, (t) => ({ ...t, answer: t.answer + event.text, doing: undefined }));
      if (event.type === "tokens") changeLast(id, (t) => ({ ...t, tokens: event.written }));
      if (event.type === "title") change(id, () => ({ title: event.title }));
      if (event.type === "allow") changeLast(id, (t) => ({ ...t, asksToRun: true }));
      if (event.type === "next") changeLast(id, (t) => ({ ...t, next: event.next }));
      if (event.type === "plan") changeLast(id, (t) => ({ ...t, plan: event.plan }));
      if (event.type === "work") {
        change(id, ({ past }) => ({ work: event.work, past: event.past ?? past, title: event.work.title }));
        listed(id);
      }
      if (event.type === "commit" && state.openId === id) openCommit(id, event.copy, event.folder);
      if (!shows(id, board)) return;
      // Several files of one part in a row must not move the camera each time.
      if (event.type === "highlight" && lit !== String(event.parts)) {
        lit = String(event.parts);
        screen!.highlight(event.parts);
      }
      if (event.type === "flow") screen!.showFlow(event.flow);
    }
    const request = streamAnswer({ ...sent, board, chat: id, make, cut }, receive);
    stops.set(id, request.stop);
    let turn: Turn | undefined;
    try {
      turn = await request.done;
      const done = turn;
      changeLast(id, () => done);
    } catch (e) {
      changeLast(id, (t) => ({ ...t, doing: undefined, error: errorMessage(e) }));
    }
    stops.delete(id);
    const { stopping } = state.chats[id];
    change(id, () => ({ busy: false, stopping: false }));
    // An answer about something else must not bring back a change from before it.
    if (turn?.plan || turn?.made) showWork(id);
    void refresh().catch(() => {});

    const { waiting, work, title } = state.chats[id];
    // Before a change starts, as they may be about that.
    if (waiting.length) {
      const { next, rest } = together(waiting);
      change(id, () => ({ waiting: rest }));
      if (turn?.error === STOPPED && !stopping) changeLast(id, (t) => ({ ...t, error: undefined }));
      // After Stop, Claude does not go on with what it was at.
      return void send(id, next, { cut: !stopping });
    }
    if (stopping) return;
    if (startsItself(turn?.plan, work)) return void send(id, { question: MAKE_IT, board }, { make: true });
    if (turn?.error === STOPPED) return;
    notify(
      title ?? question,
      turn?.error
        ? "It ran into a problem"
        : work && (turn?.plan || turn?.made)
          ? SAYS[work.state]
          : "Claude answered",
    );
  }

  /** Ends an answer. It takes Claude a moment to let go, which the person need not wait for. */
  function stop(id: string) {
    const end = stops.get(id);
    if (!end) return;
    end();
    changeLast(id, (t) => ({ ...t, doing: undefined, error: STOPPED }));
    change(id, () => ({ busy: false, stopping: true }));
  }

  /** Takes away what Claude asked under its last answer. Claude need not hear of it. */
  const notNow = (id: string) => changeLast(id, (t) => ({ ...t, next: undefined }));

  /** Shows a new state in the list at once, before it is read again. */
  function listed(id: string) {
    const { work, title, turns } = state.chats[id];
    const known = state.all.find((chat) => chat.id === id);
    const now = {
      parts: [],
      ...known,
      id,
      at: new Date().toISOString(),
      title: title ?? turns[0].question,
      work: work?.state,
    };
    set({ all: [now, ...state.all.filter((chat) => chat.id !== id)] });
  }

  /** Takes a chat off the open ones. If it is on screen, a new one takes its place. */
  async function close(id: string) {
    await call("closeChat", { board: project, chat: id });
    if (state.openId === id) await open(null);
    await refresh();
  }

  /** Puts a change into the folder or takes it out. Gives the files that clash, if the person changed them too. */
  async function settle(id: string, keep: boolean, copy?: string) {
    const { work, clash } = await call("settle", { board: project, chat: id, keep, copy });
    if (clash) return clash;
    changed(id, work);
    if (keep) showWork(id);
    else if (shows(id, work.place.id)) screen!.showBoard();
    return null;
  }

  function changed(id: string, work: Work) {
    change(id, (chat) => withWork(chat, work));
    listed(id);
  }
  const openCommit = (id: string, copy?: string, folder?: FolderCommit) =>
    set({ committing: { id, copy, folder } });
  /** Commits a change by itself. If only pushing fails, that is told in the chat, as the commit is there. */
  async function commit(
    id: string,
    copy: string | undefined,
    message: string,
    push: boolean,
    whole: string[],
  ) {
    const { work, problem } = await call("commit", { board: project, chat: id, copy, message, push, whole });
    changed(id, work);
    return problem;
  }
  /** Commits files with everything in them, whoever changed them. */
  async function commitFolder(id: string, message: string, push: boolean, files: string[]) {
    const { works, problem } = await call("commitFolder", { board: project, chat: id, message, push, files });
    works.forEach((work) => changed(id, work));
    return problem;
  }

  return {
    get: () => state,
    listen(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setScreen(now: OnScreen | null) {
      const moved = now && screen?.id !== now.id;
      screen = now;
      // There is none for a moment on the way to another board.
      if (now) {
        const at = [now.id, now.part?.id, now.group?.id].join(" ");
        if (at !== seenAt) set({ subject: subjectOf(now.id, now.board, now), whole: false });
        seenAt = at;
      }
      if (moved && state.openId) showWork(state.openId);
    },
    canAsk: () => !!screen,
    askAboutAll: (whole: boolean) => set({ whole }),
    refresh,
    open,
    close,
    ask,
    settle,
    openCommit,
    closeCommit: () => set({ committing: undefined }),
    planCommit: ({ id, copy, folder }: Committing) =>
      folder
        ? call("folderPlan", { board: project })
        : call("commitPlan", { board: project, chat: id, copy }),
    commit,
    commitFolder,
    push: async (id: string, copy?: string) =>
      changed(id, await call("push", { board: project, chat: id, copy })),
    showWork,
    stop,
    notNow,
    /** The parts of the board on screen, to point at. */
    parts: () => screen?.board.parts ?? NO_PARTS,
    draft,
    keepDraft: (to: Partial<Draft>) => void drafts.set(state.openId, { ...draft(), ...to }),
  };
}
export type ChatStore = ReturnType<typeof createChats>;

/** How a chat stands, in the words of the list. */
export const SAYS: Record<Work["state"], string> = {
  planned: "Waiting for you",
  making: "Working",
  ready: "Not in your folder yet",
  stopped: "Stopped",
  kept: "Done, not committed",
  undone: "Undone",
  committed: "Committed",
};

/** Names the change of a chat where the board otherwise expects a commit. */
const PREFIX = "chat:";
export const chatChange = (id: string) => PREFIX + id;
export const chatOfChange = (change: string) =>
  change.startsWith(PREFIX) ? change.slice(PREFIX.length) : null;

const stores = new Map<string, ChatStore>();
export function chatsOf(project: string) {
  const store = stores.get(project) ?? createChats(project);
  stores.set(project, store);
  return store;
}
