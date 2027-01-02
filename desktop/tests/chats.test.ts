import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { AskEvent } from "@shared/protocol";
import { board } from "./fixtures";

const { ask, getSessionInfo } = vi.hoisted(() => ({ ask: vi.fn(), getSessionInfo: vi.fn() }));
vi.mock("../helper/claude/ask", () => ({ ask }));
vi.mock("@anthropic-ai/claude-agent-sdk", () => ({ getSessionInfo }));

const project = "acme--shop";
let data: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
beforeEach(() => vi.clearAllMocks());

const answers = (...events: AskEvent[]) =>
  ask.mockImplementationOnce(async function* () {
    yield* events;
  });
async function put(question: string, more: object = {}) {
  const { answerInChat } = await import("../helper/claude/chat");
  const abort = new AbortController();
  return answerInChat({ boardId: project, board, chatId: "one", question, abort, emit: vi.fn(), ...more });
}

it("keeps a chat, and carries on with it from any board of the project", async () => {
  const { listChats, loadChat } = await import("../helper/storage/chats");
  answers({ type: "session", id: "s1" }, { type: "text", text: "It " }, { type: "text", text: "sells." });
  await put("What is this?");
  getSessionInfo.mockResolvedValueOnce({ sessionId: "s1" });
  answers({ type: "text", text: "Orders." });
  await put("And this?", { boardId: `${project}~api`, part: board.parts[2] });

  expect(ask.mock.calls[1][0]).toMatchObject({
    session: "s1",
    question: 'About the part "api" (id api): And this?',
  });
  expect((await loadChat(project, "one"))?.turns).toEqual([
    { question: "What is this?", answer: "It sells." },
    { question: "And this?", about: "api", answer: "Orders." },
  ]);
  expect(await listChats(`${project}~api`)).toMatchObject([{ id: "one", title: "What is this?" }]);
});
it("tells Claude what was said when its own record of the chat is gone", async () => {
  getSessionInfo.mockResolvedValueOnce(undefined);
  answers({ type: "session", id: "s2" }, { type: "text", text: "Yes." });
  await put("Sure?");
  const { session, question } = ask.mock.calls[0][0];
  expect(session).toBeUndefined();
  expect(question).toContain("It sells.");
  expect(question).toMatch(/Sure\?$/);
});
it("closes a chat without losing it, and opens it again with the next message", async () => {
  const { isOpen } = await import("@shared/chat");
  const { closeChat, listChats, loadChat } = await import("../helper/storage/chats");
  const before = await loadChat(project, "one");
  const open = async () => (await listChats(project)).filter((chat) => isOpen(chat)).map(({ id }) => id);
  expect(await open()).toEqual(["one"]);
  await closeChat(project, "one");
  expect(await open()).toEqual([]);
  expect((await loadChat(project, "one"))?.turns).toEqual(before?.turns);
  answers({ type: "text", text: "Still here." });
  await put("Are you there?");
  expect(await open()).toEqual(["one"]);
  await expect(closeChat(project, "gone")).rejects.toThrow("no longer exists");
});
it("keeps the question when there is no answer", async () => {
  const { loadChat } = await import("../helper/storage/chats");
  ask.mockImplementationOnce(() => {
    throw new Error("Claude Code is not installed.");
  });
  expect(await put("Hello?", { chatId: "two" })).toMatchObject({ error: "Claude Code is not installed." });
  expect((await loadChat(project, "two"))?.turns).toHaveLength(1);
});
it("keeps what was offered or shown, with the board it belongs to", async () => {
  const { loadChat } = await import("../helper/storage/chats");
  const flow = board.flows[0];
  answers({ type: "offer", title: "A sale" }, { type: "text", text: "It sells." });
  await put("How?", { chatId: "three" });
  answers({ type: "flow", flow });
  await put("Yes", { chatId: "three" });
  const place = { id: project, names: ["shop"] };
  expect((await loadChat(project, "three"))?.turns).toEqual([
    { question: "How?", answer: "It sells.", offer: "A sale", place },
    { question: "Yes", answer: "", flow, place },
  ]);
  expect(ask.mock.calls[1][0].question).toContain('offered to show the flow "A sale"');
});
it("keeps what Claude asked under an answer, but only one thing to decide at a time", async () => {
  const next = { question: "Should it be darker?", replies: ["Make it darker"] };
  answers({ type: "text", text: "It is a choice." }, { type: "next", next });
  expect(await put("Why is it grey?", { chatId: "next" })).toMatchObject({ next });
  answers({ type: "next", next }, { type: "offer", title: "A sale" }, { type: "text", text: "So." });
  expect(await put("Make it darker", { chatId: "next" })).not.toHaveProperty("next");
  expect(ask.mock.calls[1][0].question).toContain("You asked: Should it be darker?");
  // The question can be all there is to say.
  answers({ type: "next", next });
  expect((await put("Change it", { chatId: "next" })).error).toBeUndefined();
});
it("saves an answer while it is written, without losing what was settled meanwhile", async () => {
  const { loadChat, saveChat } = await import("../helper/storage/chats");
  const work = { state: "kept", title: "A", parts: [], place: { id: project, names: [] }, differences: [], files: 1 }; // prettier-ignore
  const clock = vi.spyOn(Date, "now");
  const start = Date.now();
  ask.mockImplementationOnce(async function* () {
    yield { type: "session", id: "s9" };
    const before = (await loadChat(project, "midway"))!;
    await saveChat(project, { ...before, work: work as never });
    clock.mockReturnValue(start + 60_000);
    yield { type: "progress", text: "Read a.ts" };
    yield { type: "text", text: "Half of it" };
    await vi.waitFor(async () => {
      const half = await loadChat(project, "midway");
      expect(half).toMatchObject({
        session: "s9",
        work,
        turns: [{ steps: ["Read a.ts"], error: "Stopped" }],
      });
      expect(half?.turns[0].answer).toBe("Half of it");
    });
    yield { type: "text", text: ", and the rest." };
  });
  await put("Tell me", { chatId: "midway" });
  clock.mockRestore();
  const done = await loadChat(project, "midway");
  expect(done).toMatchObject({ work, turns: [{ answer: "Half of it, and the rest." }] });
  expect(done?.turns[0].error).toBeUndefined();
});
it("loses nothing when a chat is changed from two sides at once", async () => {
  const { loadChat, saveChat, updateChat } = await import("../helper/storage/chats");
  const turn = { question: "Hi", answer: "" };
  await saveChat(project, { id: "sides", at: "", turns: [turn] });
  await Promise.all([
    updateChat(project, "sides", (now) => ({ ...now!, turns: [{ ...turn, answer: "Half" }] })),
    updateChat(project, "sides", (now) => ({ ...now!, closed: "now" })),
    updateChat(project, "sides", (now) => ({ ...now!, title: "Hello" })),
  ]);
  expect(await loadChat(project, "sides")).toMatchObject({
    turns: [{ answer: "Half" }],
    closed: "now",
    title: "Hello",
  });
});
it("never leaves its own folder, skips broken files, and deletes chats with their project", async () => {
  const { deleteChats, listChats, loadChat, saveChat } = await import("../helper/storage/chats");
  expect(await loadChat(project, "../one")).toBeNull();
  await expect(saveChat(project, { id: "../x", at: "", turns: [] })).rejects.toThrow();
  await writeFile(path.join(data, "chats", project, "broken.json"), "{");
  expect(await listChats(project)).toHaveLength(6);
  await deleteChats(project);
  expect(await listChats(project)).toEqual([]);
});
it("says what a question is about, unless the person took that away", async () => {
  const inside = `${project}~api`;
  const group = board.groups[0];
  for (const more of [{ boardId: inside }, { boardId: inside, whole: true }, { group }, {}]) {
    answers({ type: "text", text: "Yes." });
    await put("Why?", { chatId: `about-${ask.mock.calls.length}`, ...more });
  }
  expect(ask.mock.calls.map(([{ question }]) => question)).toEqual([
    `About the inside of "${board.name}": Why?`,
    `About the whole project, not only "${board.name}": Why?`,
    `About the group "${group.label}" (id ${group.id}): Why?`,
    "Why?",
  ]);
  const { loadChat } = await import("../helper/storage/chats");
  expect((await loadChat(project, "about-1"))?.turns[0]).not.toHaveProperty("about");
  expect((await loadChat(project, "about-2"))?.turns[0].about).toBe(group.label);
});
