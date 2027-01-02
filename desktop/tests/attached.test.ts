import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { attachedProblem, MAX_ATTACHED_CHARS, type AttachedFile } from "@shared/attached";
import { partsOf, textIn } from "@/features/chat/read-file";
import { messageWith } from "../helper/claude/message";
import { board } from "./fixtures";

const { ask } = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("../helper/claude/ask", () => ({ ask }));
vi.mock("@anthropic-ai/claude-agent-sdk", () => ({ getSessionInfo: async () => undefined }));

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

const picture: AttachedFile = { id: "p", name: "screen.png", type: "image/png", data: "AAAA" };
const log: AttachedFile = { id: "l", name: "log.txt", type: "text/plain", data: "it broke" };

it("sends files before the text, each with its name", async () => {
  expect(messageWith("Why?")).toBe("Why?");
  const sent = [];
  for await (const message of messageWith("Why?", [picture, log]) as AsyncIterable<unknown>)
    sent.push(message);
  expect(sent).toMatchObject([
    {
      message: {
        content: [
          { type: "text", text: 'Attached "screen.png":' },
          { type: "image", source: { media_type: "image/png", data: "AAAA" } },
          { type: "text", text: 'Attached file "log.txt":\n\nit broke' },
          { type: "text", text: "Why?" },
        ],
      },
    },
  ]);
});
it("keeps files beside the chat, and sends them again to a Claude that was not there", async () => {
  const { answerInChat } = await import("../helper/claude/chat");
  const { listChats, loadChat } = await import("../helper/storage/chats");
  const { loadAttached } = await import("../helper/storage/attached");
  ask.mockImplementation(async function* () {
    yield { type: "text", text: "Because." };
  });
  const put = (question: string, files: AttachedFile[] = []) =>
    answerInChat({
      ...{ boardId: project, board, chatId: "one", question, files, emit: vi.fn() },
      abort: new AbortController(),
    });
  await put("Why?", [picture]);
  await put("And now?");
  const { data: _, ...named } = picture;
  expect((await loadChat(project, "one"))?.turns[0].files).toEqual([named]);
  expect(await loadAttached(project, "one", "p")).toEqual(picture);
  expect(await loadAttached(project, "one", "../one")).toBeNull();
  expect(await listChats(project)).toHaveLength(1);
  expect(ask.mock.calls[1][0].files).toEqual([picture]);
  expect(ask.mock.calls[1][0].question).toContain("(with screen.png) Why?");
});
it("refuses what does not fit or cannot be read", () => {
  expect(attachedProblem([picture, log])).toBeNull();
  expect(attachedProblem(Array(11).fill(log))).toMatch("At most 10");
  expect(attachedProblem([{ ...log, data: "a".repeat(MAX_ATTACHED_CHARS + 1) }])).toMatch("too large");
  expect(attachedProblem([{ ...picture, type: "image/heic" }])).toMatch("cannot read screen.png");
});
it("tells text from other files, and takes a data URL apart", () => {
  const bytes = (...codes: number[]) => new Uint8Array(codes).buffer;
  expect([textIn(bytes(104, 105)), textIn(bytes(0, 1)), textIn(bytes(255, 254))]).toEqual(["hi", null, null]);
  expect(partsOf("data:image/png;base64,AAAA")).toEqual({ type: "image/png", data: "AAAA" });
});
