import { isOpen, type ChatSummary } from "@shared/chat";
import { byDay } from "./by-day";

export const SHOWS = [
  { id: "open", name: "Open" },
  { id: "all", name: "All" },
] as const;
export const SORTS = [
  { id: "newest", name: "Newest" },
  { id: "waiting", name: "Waiting for you" },
  { id: "name", name: "Name" },
] as const;
export type ListView = { show: (typeof SHOWS)[number]["id"]; sort: (typeof SORTS)[number]["id"] };

export const DEFAULT_VIEW: ListView = { show: "open", sort: "newest" };

/** What was chosen before. Anything unknown falls back to the default. */
export function parseView(saved: string | null): ListView {
  const [show, sort] = (saved ?? "").split(" ");
  return {
    show: SHOWS.find(({ id }) => id === show)?.id ?? DEFAULT_VIEW.show,
    sort: SORTS.find(({ id }) => id === sort)?.id ?? DEFAULT_VIEW.sort,
  };
}
export const viewText = ({ show, sort }: ListView) => `${show} ${sort}`;

/** What the person has to act on, then what goes on, then the rest. */
const URGENCY: ChatSummary["work"][] = ["ready", "planned", "stopped", "making"];
const urgency = ({ work }: ChatSummary) =>
  work && URGENCY.includes(work) ? URGENCY.indexOf(work) : URGENCY.length;

/** The chats to list. Days are only named where a long list is sorted by them. */
export function listChats(
  chats: ChatSummary[],
  { show, sort }: ListView,
  now = new Date(),
): { day?: string; chats: ChatSummary[] }[] {
  const shown = chats
    .filter((chat) => show === "all" || isOpen(chat, now.getTime()))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (sort === "waiting") shown.sort((a, b) => urgency(a) - urgency(b));
  if (sort === "name") shown.sort((a, b) => a.title.localeCompare(b.title));
  if (!shown.length) return [];
  return show === "all" && sort === "newest" ? byDay(shown, now) : [{ chats: shown }];
}
