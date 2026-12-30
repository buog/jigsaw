import { expect, it, vi } from "vitest";
import type { ChatSummary } from "@shared/chat";
import { closedHint, goingOn, hintFor } from "@/features/chat/ask-bar";
import { halfHeight, parseSize, roomFor, sizeToOpen } from "@/features/chat/chat-size";
import type { OpenChat } from "@/features/chat/chat-store";

vi.mock("@/lib/helper", () => ({}));
vi.mock("@/lib/notify", () => ({}));

const chat = (extra: Partial<OpenChat>): OpenChat => ({ turns: [], busy: false, waiting: [], ...extra });
const listed = (id: string, work?: ChatSummary["work"]): ChatSummary => ({
  id,
  title: id,
  at: new Date().toISOString(),
  parts: [],
  work,
});
const checklist = { steps: ["a", "b", "c"], done: 1 };

it("opens over the board, and leaves it in view while a change is made", () => {
  expect(sizeToOpen(null, false)).toBe("full");
  expect(sizeToOpen(null, true)).toBe("half");
  expect(sizeToOpen("full", true)).toBe("full");
  expect([parseSize("half"), parseSize("closed"), parseSize(null)]).toEqual(["half", null, null]);
});
it("keeps the board clear of the chat, but does not move it behind a full one", () => {
  expect(roomFor("half", 900)).toBe(halfHeight(900));
  expect(roomFor("full", 900)).toBe(roomFor("closed", 900));
});
it("points at what Claude is busy with, then at what waits for the person", () => {
  const busy = chat({ busy: true, title: "Retry", turns: [{ question: "q", answer: "", checklist }] });
  const all = [listed("asked"), listed("plan", "planned"), listed("done", "ready"), listed("old", "kept")];
  expect(goingOn({ a: busy }, all)).toMatchObject({ id: "a", title: "Retry", says: "2 of 3", busy: true });
  expect(goingOn({}, all)).toMatchObject({ id: "done", says: "Not in your folder yet", busy: false });
  expect(goingOn({}, [listed("asked"), listed("old", "kept")])).toBeNull();
});
it("hints at what can be typed", () => {
  expect(hintFor(null)).toBe("Ask, or say what to change");
  expect(hintFor(null, "Job API")).toBe("Ask or change Job API");
  expect(hintFor(chat({}))).toBe("Reply");
  expect(closedHint(chat({ title: "Retry" }))).toBe("Reply to “Retry”");
  expect(closedHint(chat({ title: "Retry" }), "Job API")).toBe("Ask or change Job API");
});
