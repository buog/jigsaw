import type { ChatSummary } from "@shared/chat";
import { dayOf } from "@/lib/day";

/** Chats under the day they were last used, newest first. Days without any are left out. */
export function byDay(chats: ChatSummary[], now = new Date()) {
  const groupOf = ({ at }: ChatSummary) => {
    const day = dayOf(at, now);
    return day === "Today" || day === "Yesterday" ? day : "Earlier";
  };
  return ["Today", "Yesterday", "Earlier"]
    .map((day) => ({ day, chats: chats.filter((chat) => groupOf(chat) === day) }))
    .filter((group) => group.chats.length > 0);
}
