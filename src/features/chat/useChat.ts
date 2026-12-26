import { useEffect, useRef, useState } from "react";
import type { Group, Part } from "@shared/board";
import { errorMessage } from "@shared/errors";
import type { AskEvent } from "@shared/protocol";
import { streamAnswer } from "@/lib/helper";

export type Turn = {
  question: string;
  /** The part or group it was asked about. */
  about?: string;
  answer: string;
  /** What Claude is doing before it starts to write. */
  activity: string;
  error?: string;
};
type Conversation = { turns: Turn[]; session?: string };

/** Conversations last while the app is open, so moving between boards keeps them. */
const conversations = new Map<string, Conversation>();
const load = (board: string) => conversations.get(board) ?? { turns: [] };
const save = (board: string, change: Partial<Conversation>) =>
  conversations.set(board, { ...load(board), ...change });

const nameOf = (subject: Part | Group) => ("label" in subject ? subject.label : subject.name);
const introduce = (subject: Part | Group) =>
  `About the ${"label" in subject ? "group" : "part"} "${nameOf(subject)}" (id ${subject.id}): `;

/** A conversation about one board. `onHighlight` hears which parts an answer points at. */
export function useChat(board: string, onHighlight: (parts: string[]) => void) {
  const [turns, setTurns] = useState(() => load(board).turns);
  const [busy, setBusy] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);

  const update = (next: Turn[]) => {
    save(board, { turns: next });
    setTurns(next);
  };
  const updateLast = (change: (turn: Turn) => Partial<Turn>) => {
    const all = load(board).turns;
    const last = all[all.length - 1];
    update([...all.slice(0, -1), { ...last, ...change(last) }]);
  };

  function receive(event: AskEvent) {
    switch (event.type) {
      case "session":
        save(board, { session: event.id });
        break;
      case "highlight":
        onHighlight(event.parts);
        break;
      case "progress":
        updateLast(() => ({ activity: event.text }));
        break;
      case "text":
        updateLast((t) => ({ answer: t.answer + event.text, activity: "" }));
        break;
      case "error":
        updateLast(() => ({ error: event.message }));
        break;
    }
  }

  async function ask(question: string, subject: Part | Group | null) {
    if (busy) return;
    setBusy(true);
    update([
      ...load(board).turns,
      { question, about: subject ? nameOf(subject) : undefined, answer: "", activity: "Reading the code" },
    ]);
    const request = streamAnswer(
      { board, question: (subject ? introduce(subject) : "") + question, session: load(board).session },
      receive,
    );
    let stopped = false;
    cancel.current = () => {
      stopped = true;
      request.stop();
    };
    try {
      await request.done;
      const silent = (t: Turn) => (t.answer ? undefined : "No answer came back. Try again.");
      updateLast((t) => ({ activity: "", error: stopped ? "Stopped" : (t.error ?? silent(t)) }));
    } catch (e) {
      updateLast(() => ({ activity: "", error: errorMessage(e) }));
    }
    cancel.current = null;
    setBusy(false);
  }

  return { turns, busy, ask, stop: () => cancel.current?.() };
}
export type Chat = ReturnType<typeof useChat>;
