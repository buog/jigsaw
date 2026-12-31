import type { Query, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { expect, it, vi } from "vitest";
import { STOPPED, type Turn } from "@shared/chat";
import type { AskEvent } from "@shared/protocol";
import { createChats, type OnScreen } from "@/features/chat/chat-store";
import { untilStopped } from "../helper/claude/stopping";
import { board } from "./fixtures";

const { call, streamAnswer } = vi.hoisted(() => ({ call: vi.fn(async () => []), streamAnswer: vi.fn() }));
vi.mock("@/lib/helper", () => ({ call, streamAnswer }));
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }));

/** A session that goes on until it is asked to stop, and then says a little more. */
function session(kill: AbortController, says: string[]) {
  const interrupt = vi.fn(async () => undefined);
  const messages = (async function* () {
    for (const text of says) yield { text } as unknown as SDKMessage;
    await vi.waitUntil(() => interrupt.mock.calls.length || kill.signal.aborted, { interval: 1 });
    yield { text: "late" } as unknown as SDKMessage;
    throw new Error("Interrupted");
  })();
  return Object.assign(messages, { interrupt }) as unknown as Query & { interrupt: typeof interrupt };
}
async function stopAfter(says: string[]) {
  const stop = new AbortController();
  let killed!: AbortSignal;
  let made!: ReturnType<typeof session>;
  const start = (kill: AbortController) => {
    killed = kill.signal;
    return (made = session(kill, says));
  };
  const heard: unknown[] = [];
  setTimeout(() => stop.abort(), 10);
  for await (const message of untilStopped(start, stop.signal)) heard.push(message);
  return { heard, asked: made.interrupt.mock.calls.length, killed: killed.aborted };
}

it("asks Claude to stop once it is at work, and passes on nothing after that", async () => {
  expect(await stopAfter(["It sells"])).toEqual({ heard: [{ text: "It sells" }], asked: 1, killed: false });
});
it("ends Claude if it had not begun, and does not start it after Stop", async () => {
  expect(await stopAfter([])).toEqual({ heard: [], asked: 0, killed: true });
  const start = vi.fn();
  for await (const message of untilStopped(start, AbortSignal.abort())) expect(message).toBeUndefined();
  expect(start).not.toHaveBeenCalled();
});

/** A chat with an answer on its way, that ends when the test says so. */
function asked() {
  const answers: { emit(event: AskEvent): void; end(turn: Partial<Turn>): void; stop: () => void }[] = [];
  streamAnswer.mockReset().mockImplementation((_, emit) => {
    let end!: (turn: Partial<Turn>) => void;
    const done = new Promise((resolve) => (end = (turn) => resolve({ question: "", answer: "", ...turn })));
    const stop = vi.fn();
    answers.push({ emit, end, stop });
    return { done, stop };
  });
  const store = createChats("acme--shop");
  const nothing = () => {};
  const screen = { highlight: nothing, compare: nothing, showFlow: () => true, showBoard: nothing };
  store.setScreen({ id: "acme--shop", board, part: null, group: null, ...screen } satisfies OnScreen);
  store.ask("What is this?");
  const id = store.get().openId!;
  return { store, id, answers, chat: () => store.get().chats[id] };
}

it("looks stopped at once, and writes nothing more", () => {
  const { store, id, answers, chat } = asked();
  answers[0].emit({ type: "text", text: "It sells" });
  store.stop(id);
  answers[0].emit({ type: "text", text: " things" });
  expect(answers[0].stop).toHaveBeenCalledOnce();
  expect(chat()).toMatchObject({ busy: false, turns: [{ answer: "It sells", error: STOPPED }] });
});
it("sends what is typed after Stop as soon as Claude let go, as a new question", async () => {
  const { store, id, answers, chat } = asked();
  store.stop(id);
  store.ask("Something else");
  expect(streamAnswer).toHaveBeenCalledTimes(1);
  expect(chat().waiting).toHaveLength(1);
  answers[0].end({ error: STOPPED });
  await vi.waitFor(() => expect(streamAnswer).toHaveBeenCalledTimes(2));
  expect(streamAnswer.mock.calls[1][0]).toMatchObject({ question: "Something else", cut: false });
  expect(chat()).toMatchObject({ busy: true, stopping: false, waiting: [] });
  expect(chat().turns[0].error).toBe(STOPPED);
});
it("does not start a change that was proposed just before Stop", async () => {
  const { store, id, answers, chat } = asked();
  store.stop(id);
  answers[0].emit({
    type: "work",
    work: {
      ...{ state: "planned", title: "Twice", parts: [], differences: [], files: 0 },
      place: { id: "acme--shop", names: ["shop"] },
    },
  });
  answers[0].end({ plan: { title: "Twice", what: "", parts: [] } });
  await vi.waitFor(() => expect(chat().stopping).toBe(false));
  expect(streamAnswer).toHaveBeenCalledTimes(1);
});
