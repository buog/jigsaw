import { expect, it } from "vitest";
import type { ChatSummary } from "@shared/chat";
import { DEFAULT_VIEW, listChats, parseView, viewText } from "@/features/chat/chat-list";

const now = new Date(2026, 5, 15, 12);
const chat = (title: string, day: number, work?: ChatSummary["work"]): ChatSummary => ({
  id: title,
  title,
  at: new Date(2026, 5, day, 11).toISOString(),
  parts: [],
  work,
});
const chats = [chat("Kept", 15, "kept"), chat("Asked", 15), chat("Ready", 12, "ready"), chat("Old", 1)];
const titles = (view: Parameters<typeof listChats>[1]) =>
  listChats(chats, view, now).map(({ day, chats: listed }) => [day, ...listed.map(({ title }) => title)]);

it("lists what is open, unless asked for all", () => {
  expect(titles(DEFAULT_VIEW)).toEqual([[undefined, "Asked", "Ready"]]);
  expect(titles({ show: "all", sort: "newest" })).toEqual([
    ["Today", "Kept", "Asked"],
    ["Earlier", "Ready", "Old"],
  ]);
});
it("sorts by what waits for you, and by name", () => {
  expect(titles({ show: "all", sort: "waiting" })).toEqual([[undefined, "Ready", "Kept", "Asked", "Old"]]);
  expect(titles({ show: "all", sort: "name" })).toEqual([[undefined, "Asked", "Kept", "Old", "Ready"]]);
});
it("remembers the choice, and starts with open", () => {
  expect(parseView(viewText({ show: "all", sort: "name" }))).toEqual({ show: "all", sort: "name" });
  expect([parseView(null), parseView("gone wrong")]).toEqual([DEFAULT_VIEW, DEFAULT_VIEW]);
});
