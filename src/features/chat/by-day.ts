import type { ChatSummary } from "@shared/chat";

const startOfDay = (date: Date, daysAgo = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime();

/** Chats under the day they were last used, newest first. Days without any are left out. */
export function byDay(chats: ChatSummary[], now = new Date()) {
  const today = startOfDay(now);
  const yesterday = startOfDay(now, 1);
  const dayOf = ({ at }: ChatSummary) => {
    const time = new Date(at).getTime();
    return time >= today ? "Today" : time >= yesterday ? "Yesterday" : "Earlier";
  };
  return ["Today", "Yesterday", "Earlier"]
    .map((day) => ({ day, chats: chats.filter((chat) => dayOf(chat) === day) }))
    .filter((group) => group.chats.length > 0);
}
