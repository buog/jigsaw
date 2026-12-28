import { useEffect, useRef, useState } from "react";
import type { Board, Flow, Part } from "@shared/board";
import { newChatId, subjectOf, type Turn } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import type { AskEvent } from "@shared/protocol";
import { call, streamAnswer } from "@/lib/helper";

/** What a question can be about: the board on screen, with the part that is open on it. */
export type OnScreen = {
  id: string;
  board: Board;
  part: Part | null;
  /** Points at the parts an answer is about. */
  highlight(parts: string[]): void;
  /** Plays a flow. False if it no longer fits the board. */
  showFlow(flow: Flow): boolean;
};
/** A turn, with what Claude is doing before it starts to write. */
export type LiveTurn = Turn & { activity?: string };
type OpenChat = { turns: LiveTurn[]; busy: boolean };

const EMPTY: OpenChat = { turns: [], busy: false };

/** The chats about one project. Opens with the last one. An answer goes on while another chat is open. */
export function useChats(project: string, onScreen: OnScreen | null) {
  const [chats, setChats] = useState<Record<string, OpenChat>>({});
  /** Null is a new chat. Undefined until the last one is found. */
  const [openId, setOpenId] = useState<string | null>();
  const stops = useRef(new Map<string, () => void>());
  /** What was typed but not sent. */
  const unsent = useRef("");
  const screen = useRef(onScreen);
  useEffect(() => {
    screen.current = onScreen;
  });
  useEffect(() => {
    const running = stops.current;
    return () => running.forEach((stop) => stop());
  }, []);

  useEffect(() => {
    let left = false;
    void (async () => {
      const [last] = await call("chats", { board: project });
      const chat = last && (await call("chat", { board: project, chat: last.id }));
      if (left) return;
      if (chat) setChats((all) => ({ [chat.id]: { turns: chat.turns, busy: false }, ...all }));
      setOpenId((now) => (now === undefined ? (chat?.id ?? null) : now));
    })().catch(() => setOpenId((now) => now ?? null));
    return () => {
      left = true;
    };
  }, [project]);

  const change = (id: string, to: (chat: OpenChat) => Partial<OpenChat>) =>
    setChats((all) => {
      const chat = all[id] ?? EMPTY;
      return { ...all, [id]: { ...chat, ...to(chat) } };
    });
  const changeLast = (id: string, to: (turn: LiveTurn) => LiveTurn) =>
    change(id, ({ turns }) => ({ turns: turns.map((t, i) => (i === turns.length - 1 ? to(t) : t)) }));

  async function open(id: string) {
    if (!chats[id]) {
      const { turns } = await call("chat", { board: project, chat: id });
      change(id, () => ({ turns }));
    }
    setOpenId(id);
  }

  async function ask(question: string) {
    const id = openId ?? newChatId();
    if (!onScreen || chats[id]?.busy) return;
    const { id: board, part } = onScreen;
    const about = subjectOf(board, onScreen.board, part);
    setOpenId(id);
    change(id, ({ turns }) => ({
      busy: true,
      turns: [...turns, { question, about, answer: "", activity: "Reading the code" }],
    }));

    function receive(event: AskEvent) {
      if (event.type === "progress") changeLast(id, (t) => ({ ...t, activity: event.text }));
      if (event.type === "text")
        changeLast(id, (t) => ({ ...t, answer: t.answer + event.text, activity: undefined }));
      // The person may have gone to another board since.
      if (event.type === "highlight" && screen.current?.id === board) screen.current.highlight(event.parts);
      if (event.type === "flow" && screen.current?.id === board) screen.current.showFlow(event.flow);
    }
    const request = streamAnswer({ board, chat: id, question, part: part?.id }, receive);
    stops.current.set(id, request.stop);
    try {
      const turn = await request.done;
      changeLast(id, () => turn);
    } catch (e) {
      changeLast(id, (t) => ({ ...t, activity: undefined, error: errorMessage(e) }));
    }
    stops.current.delete(id);
    change(id, () => ({ busy: false }));
  }

  return {
    ...((openId && chats[openId]) || EMPTY),
    openId,
    unsentText: () => unsent.current,
    keepText: (text: string) => {
      unsent.current = text;
    },
    open,
    ask,
    startNew: () => setOpenId(null),
    stop: () => openId && stops.current.get(openId)?.(),
  };
}
export type Chats = ReturnType<typeof useChats>;
