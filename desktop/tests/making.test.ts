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
  await rm(data, { recursive: true, force: true });
});
beforeEach(async () => {
  vi.clearAllMocks();
  await rm(root, { recursive: true, force: true });
  await mkdir(root);
  await writeFile(path.join(root, "main.ts"), "start()\n");
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "-A"], { cwd: root });
});

const code = () => readFile(path.join(root, "main.ts"), "utf8");
async function put(chatId: string, question: string, make?: true | "again") {
  const { answerInChat } = await import("../helper/claude/chat");
  const events: AskEvent[] = [];
  const emit = (event: AskEvent) => void events.push(event);
  const turn = await answerInChat({
    ...{ boardId: project, board, chatId, question, make, emit },
    abort: new AbortController(),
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

it("plans, makes the change in a copy, keeps it and takes it back", async () => {
  const { settle } = await import("../helper/claude/chat");
  const { loadChat } = await import("../helper/storage/chats");
  expect(await planIt("one")).toMatchObject({ turn: { plan, error: undefined }, states: ["planned"] });
  expect(ask.mock.calls[0][0]).toMatchObject({ canChange: true });

  writes("start()\nstart()\n");
  const { turn, states } = await put("one", "Make the change", true);
  expect(turn).toMatchObject({ answer: "It starts twice now.", error: undefined });
  expect([states[0], states.at(-1)]).toEqual(["making", "ready"]);
  expect(await code()).toBe("start()\n");
  expect(await loadChat(project, "one")).toMatchObject({ title: "It starts two times", work: { files: 1 } });

  expect((await settle(project, "one", true)).work.state).toBe("kept");
  expect(await code()).toBe("start()\nstart()\n");
  expect((await settle(project, "one", false)).work.state).toBe("undone");
  expect(await code()).toBe("start()\n");
});

it("goes on in the same copy when more is asked before it is kept", async () => {
  await planIt("two");
  writes("start(1)\n");
  await put("two", "Make the change", true);
  change.mockImplementationOnce(async function* ({ dir }) {
    yield { type: "text", text: await readFile(path.join(dir, "main.ts"), "utf8") };
  });
  const { turn, states } = await put("two", "What did you do?");
  expect(turn.answer).toBe("start(1)\n");
  expect(states.at(-1)).toBe("ready");
  expect(ask).toHaveBeenCalledTimes(1);
});

it("can make it again on newer code after a clash", async () => {
  const { settle } = await import("../helper/claude/chat");
  await planIt("three");
  writes("start(1)\n");
  await put("three", "Make the change", true);
  await writeFile(path.join(root, "main.ts"), "begin()\n");
  expect(await settle(project, "three", true)).toMatchObject({
    work: { state: "ready" },
    clash: ["main.ts"],
  });
  expect(await code()).toBe("begin()\n");

  writes("begin(1)\n");
  await put("three", "Make it again", "again");
  expect(change.mock.calls[1][0].request).toContain("+start(1)");
  await settle(project, "three", true);
  expect(await code()).toBe("begin(1)\n");
});

it("can turn down a plan", async () => {
  const { settle } = await import("../helper/claude/chat");
  await planIt("five");
  expect((await settle(project, "five", false)).work.state).toBe("undone");
  await planIt("six");
  await expect(settle(project, "six", true)).rejects.toThrow("no longer here");
});

it("goes back to the plan when nothing was changed, and keeps what there is when it breaks off", async () => {
  await planIt("four");
  change.mockImplementationOnce(async function* () {
    yield { type: "text", text: "This is so already." };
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
  expect(states.at(-1)).toBe("stopped");
});
