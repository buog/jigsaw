import type { Board, Flow, Part } from "@shared/board";
import { goesOn, newChatId, subjectOf, type ChatSummary, type Turn, type Work } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import type { AskEvent, Question } from "@shared/protocol";
import { call, streamAnswer } from "@/lib/helper";
import { notify } from "@/lib/notify";

/** What a question can be about: the board on screen, with the part that is open on it. */
export type OnScreen = {
  id: string;
  board: Board;
  part: Part | null;
  /** Points at the parts an answer is about. */
  highlight(parts: string[]): void;
  /** Shows what the change of a chat makes different. */
  compare(change: string, parts: string[]): void;
  /** Plays a flow. False if it no longer fits the board. */
  showFlow(flow: Flow): boolean;
  /** Lets go of everything that stands out. */
  showBoard(): void;
};
/** A turn, with what Claude is doing while it works on it. */
export type LiveTurn = Turn & { doing?: string };
/** A message that waits until Claude is done with the one before it. */
type Waiting = { question: string; about?: string; part?: string; board: string };
export type OpenChat = { turns: LiveTurn[]; busy: boolean; waiting: Waiting[]; title?: string; work?: Work };
export type ChatsState = {
  chats: Record<string, OpenChat>;
  /** Null when no chat is open. What is typed then starts a new one. */
  openId: string | null;
  /** Every chat of the project, newest first. */
  all: ChatSummary[];
};

const EMPTY: OpenChat = { turns: [], busy: false, waiting: [] };

/** The chats of one project. They live as long as the app, so Claude goes on while the person is somewhere else. */
export function createChats(project: string) {
  let state: ChatsState = { chats: {}, openId: null, all: [] };
  let screen: OnScreen | null = null;
  const listeners = new Set<() => void>();
  const stops = new Map<string, () => void>();
  /** What was typed but not sent, in each chat. */
  const unsent = new Map<string | null, string>();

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
      const { turns, title, work } = await call("chat", { board: project, chat: id });
      change(id, () => ({ turns, title, work }));
    }
    set({ openId: id });
    if (id) showWork(id);
  }

  function ask(question: string, make?: Question["make"]) {
    if (!screen) return;
    // Sent now, so it must not wait in the box of a new chat.
    if (!make) unsent.delete(state.openId);
    const { id: board, part } = screen;
    const id = state.openId ?? newChatId();
    const about = make ? undefined : subjectOf(board, screen.board, part);
    const message = { question, about, part: part?.id, board };
    if (state.chats[id]?.busy) return change(id, ({ waiting }) => ({ waiting: [...waiting, message] }));
    set({ openId: id });
    void send(id, message, make);
  }

  async function send(id: string, { question, about, part, board }: Waiting, make?: Question["make"]) {
    const making = !!make || goesOn(state.chats[id]?.work);
    change(id, ({ turns }) => ({
      busy: true,
      turns: [
        ...turns,
        { question, about, answer: "", doing: making ? "Getting a copy ready" : "Reading the code" },
      ],
    }));
    let lit = "";
    function receive(event: AskEvent) {
      if (event.type === "progress")
        changeLast(id, (t) => ({
          ...t,
          doing: event.text,
          steps: [...new Set([...(t.steps ?? []), event.text])],
        }));
      // What it did last belongs to the step before.
      if (event.type === "checklist")
        changeLast(id, (t) => ({ ...t, checklist: event.checklist, doing: undefined }));
      if (event.type === "text")
        changeLast(id, (t) => ({ ...t, answer: t.answer + event.text, doing: undefined }));
      if (event.type === "title") change(id, () => ({ title: event.title }));
      if (event.type === "plan") changeLast(id, (t) => ({ ...t, plan: event.plan }));
      if (event.type === "work") {
        change(id, () => ({ work: event.work, title: event.work.title }));
        listed(id);
      }
      if (!shows(id, board)) return;
      // Several files of one part in a row must not move the camera each time.
      if (event.type === "highlight" && lit !== String(event.parts)) {
        lit = String(event.parts);
        screen!.highlight(event.parts);
      }
      if (event.type === "flow") screen!.showFlow(event.flow);
    }
    const request = streamAnswer({ board, chat: id, question, part, make }, receive);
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
    change(id, () => ({ busy: false }));
    showWork(id);
    void refresh().catch(() => {});

    const { waiting, work, title } = state.chats[id];
    if (turn?.plan?.small && work?.state === "planned")
      return void send(id, { question: MAKE_IT, board }, true);
    if (waiting.length) {
      change(id, () => ({ waiting: waiting.slice(1) }));
      return void send(id, waiting[0]);
    }
    if (turn?.error === "Stopped") return;
    notify(
      title ?? question,
      turn?.error ? "It ran into a problem" : work ? SAYS[work.state] : "Claude answered",
    );
  }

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

  /** Keeps or undoes the change of the open chat. Gives the files that clash, if the person changed them too. */
  async function settle(id: string, keep: boolean) {
    const { work, clash } = await call("settle", { board: project, chat: id, keep });
    if (clash) return clash;
    change(id, () => ({ work }));
    listed(id);
    if (!keep && shows(id, work.place.id)) screen!.showBoard();
    return null;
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
      if (moved && state.openId) showWork(state.openId);
    },
    canAsk: () => !!screen,
    refresh,
    open,
    ask,
    settle,
    showWork,
    stop: (id: string) => stops.get(id)?.(),
    dropWaiting: (id: string, at: number) =>
      change(id, ({ waiting }) => ({ waiting: waiting.filter((_, i) => i !== at) })),
    unsentText: () => unsent.get(state.openId) ?? "",
    keepText: (text: string) => void unsent.set(state.openId, text),
  };
}
export type ChatStore = ReturnType<typeof createChats>;

export const MAKE_IT = "Make the change";
/** How a chat stands, in the words of the list. */
export const SAYS: Record<Work["state"], string> = {
  planned: "Waiting for you",
  making: "Working",
  ready: "Ready to check",
  stopped: "Stopped",
  kept: "Kept",
  undone: "Undone",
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
