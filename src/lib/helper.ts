import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { AskEvent, Command, Input, Output, Reply } from "@shared/protocol";

type Pending = { resolve(data: unknown): void; reject(e: Error): void; onEvent?(event: AskEvent): void };

const pending = new Map<number, Pending>();
// Starts at a random number, so replies meant for a reloaded window are not mistaken for new ones.
let nextId = Math.floor(Math.random() * 1e9);

function receive(line: string) {
  const reply = JSON.parse(line) as Reply;
  const request = pending.get(reply.id);
  if (!request) return;
  if ("event" in reply) return request.onEvent?.(reply.event);
  pending.delete(reply.id);
  if ("error" in reply) request.reject(new Error(reply.error));
  else request.resolve(reply.data);
}

function failAll() {
  const error = new Error("The part of the app that reads code stopped. Try again to restart it.");
  for (const request of pending.values()) request.reject(error);
  pending.clear();
}

const listening = Promise.all([
  listen<string>("helper", ({ payload }) => receive(payload)),
  listen("helper-ended", failAll),
]);

function start<C extends Command>(command: C, input: Input<C>, onEvent?: Pending["onEvent"]) {
  const id = nextId++;
  const done = new Promise<Output<C>>((resolve, reject) => {
    pending.set(id, { resolve: (data) => resolve(data as Output<C>), reject, onEvent });
    listening
      .then(() => invoke("send", { line: JSON.stringify({ id, command, input }) }))
      .catch((e) => {
        pending.delete(id);
        reject(new Error(String(e)));
      });
  });
  return { id, done };
}

/** Asks the helper program to do something and waits for the result. */
export const call = <C extends Command>(command: C, input: Input<C>) => start(command, input).done;

/** Asks a question, passing on each event as it arrives. */
export function streamAnswer(input: Input<"ask">, onEvent: (event: AskEvent) => void) {
  const { id, done } = start("ask", input, onEvent);
  return { done, stop: () => void call("stop", { request: id }).catch(() => {}) };
}
