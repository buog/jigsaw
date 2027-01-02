import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { AskEvent } from "@shared/protocol";
import { board } from "./fixtures";

const { ask, change } = vi.hoisted(() => ({ ask: vi.fn(), change: vi.fn() }));
vi.mock("../helper/claude/ask", () => ({ ask }));
vi.mock("../helper/claude/change", () => ({ change }));
vi.mock("@anthropic-ai/claude-agent-sdk", () => ({ getSessionInfo: async () => ({ sessionId: "s" }) }));

const project = "_folder--shop-1a2b3c4d";
const plan = { title: "It starts twice", what: "Starting happens two times.", parts: ["api"] };
let data: string;
let root: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
  root = path.join(data, "shop");
  await mkdir(path.join(data, "folders"), { recursive: true });
  await writeFile(path.join(data, "folders", `${project}.txt`), root);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
beforeEach(async () => {
  vi.clearAllMocks();
  await rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  await mkdir(root);
  await writeFile(path.join(root, "main.ts"), "start()\n");
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "-A"], { cwd: root });
});

const code = () => readFile(path.join(root, "main.ts"), "utf8");
async function put(
  chatId: string,
  question: string,
  make?: true | "again",
  { cut, abort = new AbortController() }: { cut?: boolean; abort?: AbortController } = {},
) {
  const { answerInChat } = await import("../helper/claude/chat");
  const events: AskEvent[] = [];
  const emit = (event: AskEvent) => void events.push(event);
  const turn = await answerInChat({
    ...{ boardId: project, board, chatId, question, make, cut, emit },
    abort,
  });
  return { turn, states: events.flatMap((e) => (e.type === "work" ? e.work.state : [])) };
}
const planIt = (chatId: string) => {
  ask.mockImplementationOnce(async function* () {
    yield { type: "plan", plan };
  });
  return put(chatId, "Start twice");
};
const writes = (text: string) =>
  change.mockImplementationOnce(async function* ({ dir, onDifferences }) {
    await writeFile(path.join(dir, "main.ts"), text);
    onDifferences("It starts two times", []);
    yield { type: "text", text: "It starts twice now." };
  });

const which = (chat: string) => ({ board: project, chat });
it("plans, makes the change in a copy, puts it in the folder and takes it back", async () => {
  const { settle } = await import("../helper/claude/settle");
  const { loadChat } = await import("../helper/storage/chats");
  expect(await planIt("one")).toMatchObject({ turn: { plan, error: undefined }, states: ["planned"] });
  expect(ask.mock.calls[0][0]).toMatchObject({ canChange: true });

  writes("start()\nstart()\n");
  const { turn, states } = await put("one", "Make the change", true);
  expect(turn).toMatchObject({ answer: "It starts twice now.", error: undefined });
  expect([states[0], states.at(-1)]).toEqual(["making", "kept"]);
  expect(await code()).toBe("start()\nstart()\n");
  expect(await loadChat(project, "one")).toMatchObject({ title: "It starts two times", work: { files: 1 } });

  expect((await settle({ ...which("one"), keep: false })).work.state).toBe("undone");
  expect(await code()).toBe("start()\n");
  expect((await settle({ ...which("one"), keep: true })).work.state).toBe("kept");
  expect(await code()).toBe("start()\nstart()\n");
});

it("keeps each change of a chat apart, so that an older one can be undone too", async () => {
  const { settle } = await import("../helper/claude/settle");
  const { loadChat } = await import("../helper/storage/chats");
  await writeFile(path.join(root, "main.ts"), "a\nb\nc\nd\ne\n");
  await planIt("two");
  writes("A\nb\nc\nd\ne\n");
  const first = await put("two", "Make the change", true);
  await planIt("two");
  writes("A\nb\nc\nd\nE\n");
  const second = await put("two", "Make the change", true);
  expect(first.turn.made).not.toBe(second.turn.made);
  expect(await code()).toBe("A\nb\nc\nd\nE\n");
  await settle({ ...which("two"), copy: first.turn.made, keep: false });
  expect(await code()).toBe("a\nb\nc\nd\nE\n");
  expect(await loadChat(project, "two")).toMatchObject({
    work: { state: "kept" },
    past: [{ state: "undone" }],
  });
});

it("goes on in the same copy after it broke off", async () => {
  await planIt("half");
  change.mockImplementationOnce(async function* ({ dir }) {
    await writeFile(path.join(dir, "main.ts"), "half\n");
    yield { type: "error", message: "Usage limit reached" };
  });
  expect((await put("half", "Make the change", true)).states.at(-1)).toBe("stopped");
  expect(await code()).toBe("start()\n");
  writes("whole\n");
  expect((await put("half", "Go on")).states.at(-1)).toBe("kept");
  expect(await code()).toBe("whole\n");
  expect(ask).toHaveBeenCalledTimes(1);
});

it("leaves the folder alone after a clash, and can make it again on newer code", async () => {
  await planIt("three");
  change.mockImplementationOnce(async function* ({ dir }) {
    await writeFile(path.join(dir, "main.ts"), "start(1)\n");
    // The person types on meanwhile.
    await writeFile(path.join(root, "main.ts"), "begin()\n");
    yield { type: "text", text: "Done." };
  });
  await put("three", "Make the change", true);
  const { loadChat } = await import("../helper/storage/chats");
  expect((await loadChat(project, "three"))?.work).toMatchObject({ state: "ready", clash: ["main.ts"] });
  expect(await code()).toBe("begin()\n");

  writes("begin(1)\n");
  expect((await put("three", "Make it again", "again")).states.at(-1)).toBe("kept");
  expect(change.mock.calls[1][0].request).toContain("+start(1)");
  expect(await code()).toBe("begin(1)\n");
  expect((await loadChat(project, "three"))?.work?.clash).toBeUndefined();
});

it("does not forget that a change was undone while Claude was answering", async () => {
  const { settle } = await import("../helper/claude/settle");
  const { loadChat } = await import("../helper/storage/chats");
  await planIt("meanwhile");
  writes("start(1)\n");
  await put("meanwhile", "Make the change", true);
  ask.mockImplementationOnce(async function* () {
    await settle({ ...which("meanwhile"), keep: false });
    yield { type: "text", text: "Yes." };
  });
  await put("meanwhile", "Is it fast?");
  expect((await loadChat(project, "meanwhile"))?.work?.state).toBe("undone");
});

it("can turn down a plan", async () => {
  const { settle } = await import("../helper/claude/settle");
  const { loadChat } = await import("../helper/storage/chats");
  await planIt("five");
  expect((await settle({ ...which("five"), keep: false })).work.state).toBe("undone");
  // Only a try that found nothing to do says so.
  expect((await loadChat(project, "five"))?.turns.at(-1)?.unchanged).toBeUndefined();
  await planIt("six");
  await expect(settle({ ...which("six"), keep: true })).rejects.toThrow("no longer here");
});

it("is over when there was nothing to change, and keeps what there is when it breaks off", async () => {
  await planIt("four");
  change.mockImplementationOnce(async function* () {
    yield { type: "text", text: "This is so already." };
  });
  // Otherwise the button came back each time it was pressed.
  const nothing = await put("four", "Make the change", true);
  expect(nothing.states.at(-1)).toBe("undone");
  expect(nothing.turn.unchanged).toBe(true);
  expect((await planIt("four")).turn.unchanged).toBeUndefined();
  change.mockImplementationOnce(async function* () {
    yield { type: "error", message: "Usage limit reached" };
  });
  expect((await put("four", "Make the change", true)).states.at(-1)).toBe("planned");
  change.mockImplementationOnce(async function* ({ dir }) {
    await writeFile(path.join(dir, "main.ts"), "half\n");
    yield { type: "checklist", checklist: { steps: ["Start once", "Start again"], done: 1 } };
    yield { type: "error", message: "Usage limit reached" };
  });
  const { turn, states } = await put("four", "Make the change", true);
  expect(turn.error).toBe("Usage limit reached");
  expect(turn.checklist?.done).toBe(1);
  expect(turn.unchanged).toBeUndefined();
  expect(states.at(-1)).toBe("stopped");
});

/** Claude at work until the person sends something else. */
const cutsOff = (mock: typeof ask, abort: AbortController, file?: string) =>
  mock.mockImplementationOnce(async function* ({ dir }) {
    yield { type: "session", id: "s" };
    yield { type: "text", text: "It starts" };
    if (file) await writeFile(path.join(dir, "main.ts"), file);
    abort.abort();
    throw new Error("Aborted");
  });

it("responds to a message sent during an answer, and knows how far it was", async () => {
  const { loadChat } = await import("../helper/storage/chats");
  const abort = new AbortController();
  cutsOff(ask, abort);
  expect((await put("cut-ask", "How does it start?", undefined, { abort })).turn.error).toBe("Stopped");
  ask.mockImplementationOnce(async function* () {
    yield { type: "text", text: "No problem." };
  });
  await put("cut-ask", "Never mind", undefined, { cut: true });
  const { question } = ask.mock.calls[1][0];
  expect(question).toContain('what I saw of your answer: "It starts"');
  expect(question).toMatch(/Never mind$/);
  expect((await loadChat(project, "cut-ask"))!.turns.map(({ error }) => error)).toEqual([
    undefined,
    undefined,
  ]);
});

it.each([
  ["before", undefined],
  ["after", "start()\nstart()\n"],
])("goes on with a change when a message comes %s the first edit", async (_, file) => {
  const chat = `cut-${file ? "after" : "before"}`;
  const abort = new AbortController();
  await planIt(chat);
  cutsOff(change, abort, file);
  await put(chat, "Make the change", true, { abort });
  expect(await code()).toBe("start()\n");

  writes("start()\nstart()\nstop()\n");
  const { states } = await put(chat, "Stop it too", undefined, { cut: true });
  expect(states.at(-1)).toBe("kept");
  expect(change.mock.calls[1][0].request).toMatch(/still making the change[^]*Stop it too$/);
  expect(change.mock.calls[1][0].dir).toBe(change.mock.calls[0][0].dir);
  expect(await code()).toBe("start()\nstart()\nstop()\n");
});

it("asks for a proposal again if it had not started when a message came", async () => {
  await planIt("cut-plan");
  ask.mockImplementationOnce(async function* () {
    yield { type: "plan", plan };
  });
  await put("cut-plan", "And stop it", undefined, { cut: true });
  expect(ask.mock.calls[1][0].question).toContain("propose it again");
  expect(change).not.toHaveBeenCalled();
});

it("starts nothing by itself after the person pressed Stop", async () => {
  const abort = new AbortController();
  cutsOff(ask, abort);
  await put("stopped", "How does it start?", undefined, { abort });
  ask.mockImplementationOnce(async function* () {
    yield { type: "text", text: "Fine." };
  });
  await put("stopped", "Something else");
  expect(ask.mock.calls[1][0].question).toBe("Something else");
});

it("says how the tests went only if they ran on the code as it ended up", async () => {
  const { loadChat } = await import("../helper/storage/chats");
  const makes = async (chatId: string, after?: string) => {
    await writeFile(path.join(root, "main.ts"), "start()\n");
    await planIt(chatId);
    change.mockImplementationOnce(async function* ({ dir, onTests }) {
      await writeFile(path.join(dir, "main.ts"), "tested\n");
      await onTests(true);
      if (after) await writeFile(path.join(dir, "main.ts"), after);
      yield { type: "text", text: "Done." };
    });
    await put(chatId, "Make the change", true);
    return (await loadChat(project, chatId))?.work;
  };
  expect(await makes("tested")).toMatchObject({ state: "kept", tests: "passed" });
  expect((await makes("later", "changed again\n"))?.tests).toBeUndefined();
});
// Only a Mac can run them safely.
it.runIf(process.platform === "darwin")(
  "lets Claude run checks only in a project the person allowed",
  async () => {
    const { saveSettings } = await import("../helper/storage/settings");
    const answers = () =>
      ask.mockImplementationOnce(async function* () {
        yield { type: "allow" };
        yield { type: "text", text: "Not run." };
      });
    answers();
    const { turn } = await put("may", "Do the tests pass?");
    expect(turn.asksToRun).toBe(true);
    expect(ask.mock.calls[0][0].trying).toBeUndefined();
    await saveSettings({ runsChecks: [project] });
    answers();
    await put("may", "Yes, run the tests");
    expect(ask.mock.calls[1][0].trying).toBeDefined();
    await saveSettings({ runsChecks: [] });
  },
);
