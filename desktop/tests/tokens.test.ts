import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { expect, it } from "vitest";
import { follow } from "../helper/claude/follow";

const streamed = (event: object) => ({ type: "stream_event", event }) as SDKMessage;
const start = streamed({ type: "message_start" });
const wrote = (output_tokens: number) =>
  streamed({ type: "message_delta", delta: {}, usage: { input_tokens: 9000, output_tokens } });

it("adds up the tokens of all messages, without those Claude read", async () => {
  async function* messages() {
    // The count of one message can come more than once, each time from its start.
    yield* [start, wrote(100), wrote(250), start, wrote(40)];
  }
  const counts: number[] = [];
  for await (const event of follow(messages(), "/", []))
    if (event.type === "tokens") counts.push(event.written);
  expect(counts).toEqual([100, 250, 290]);
});

it("says what Claude searches for", async () => {
  const uses = (name: string, input: object) =>
    ({
      type: "assistant",
      message: { content: [{ type: "tool_use", name, input }] },
    }) as unknown as SDKMessage;
  async function* messages() {
    yield* [uses("Grep", { pattern: "send_mail" }), uses("Glob", { pattern: "x".repeat(80) })];
  }
  const said: string[] = [];
  for await (const event of follow(messages(), "/", [])) if (event.type === "progress") said.push(event.text);
  expect(said).toEqual(["Searched for “send_mail”", `Searched for “${"x".repeat(60)}…”`]);
});
