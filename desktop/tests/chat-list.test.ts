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
const chats = [
  chat("Committed", 15, "committed"),
  chat("Asked", 15),
  chat("Ready", 12, "ready"),
  chat("Old", 1),
];
const titles = (view: Parameters<typeof listChats>[1]) =>
  listChats(chats, view, now).map(({ title }) => title);

it("lists everything, or only what is open", () => {
  expect(titles({ show: "open", sort: "newest" })).toEqual(["Asked", "Ready"]);
  expect(titles({ show: "all", sort: "newest" })).toEqual(["Committed", "Asked", "Ready", "Old"]);
});
it("sorts by what waits for you, and by name", () => {
  expect(titles({ show: "all", sort: "waiting" })).toEqual(["Ready", "Committed", "Asked", "Old"]);
  expect(titles({ show: "all", sort: "name" })).toEqual(["Asked", "Committed", "Old", "Ready"]);
});
it("remembers the choice, and starts with what is open", () => {
  expect(parseView(viewText({ show: "all", sort: "name" }))).toEqual({ show: "all", sort: "name" });
  expect(DEFAULT_VIEW.show).toBe("open");
  expect([parseView(null), parseView("gone wrong")]).toEqual([DEFAULT_VIEW, DEFAULT_VIEW]);
});
