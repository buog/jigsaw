import { goesOn, isOpen, type ChatSummary } from "@shared/chat";
import { SAYS, type OpenChat } from "./chat-store";

const REPLY = "Reply";

/** What can be typed now, as the hint in the box. */
export function hintFor(chat: OpenChat | null, subject?: string) {
  const { work } = chat ?? {};
  if (work && (goesOn(work) || work.state === "making")) return `Add to “${work.title}”`;
  if (subject) return `Ask or change ${subject}`;
  return chat ? REPLY : "Ask, or say what to change";
}

/** The same while the chat is closed, where nothing else says which chat it goes to. */
export function closedHint(chat: OpenChat | null, subject?: string) {
  const title = chat?.title ?? chat?.turns[0]?.question;
  const hint = hintFor(chat, subject);
  return hint === REPLY && title ? `Reply to “${title}”` : hint;
}

export type GoingOn = { id: string; title: string; says: string; busy: boolean };

/** The one chat to point at while the chat is closed: what Claude is busy with, or else what waits for the person. */
export function goingOn(chats: Record<string, OpenChat>, all: ChatSummary[]): GoingOn | null {
  const busy = Object.entries(chats).find(([, chat]) => chat.busy);
  if (busy) {
    const [id, { title, turns }] = busy;
    const last = turns[turns.length - 1];
    const steps = last?.checklist?.steps.length ?? 0;
    const says = steps ? `${Math.min(last.checklist!.done + 1, steps)} of ${steps}` : SAYS.making;
    return { id, title: title ?? turns[0]?.question ?? "", says, busy: true };
  }
  const open = all.filter((chat) => isOpen(chat));
  const waiting = open.find(({ work }) => work === "ready") ?? open.find(({ work }) => work === "planned");
  return waiting ? { id: waiting.id, title: waiting.title, says: SAYS[waiting.work!], busy: false } : null;
}
