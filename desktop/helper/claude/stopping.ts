import type { Query, SDKMessage } from "@anthropic-ai/claude-agent-sdk";

/** How long Claude has to stop by itself. */
const PATIENCE_MS = 1500;

/**
 * Runs a session that stops soon when it is told to, and passes on nothing after that. It ends once Claude is really
 * done, so nothing is still changing files by then.
 * Claude is asked to stop, as it then remembers what it had said. Ending it outright takes seconds, and is only quicker
 * while it is still starting.
 */
export async function* untilStopped(
  start: (kill: AbortController) => Query,
  stop: AbortSignal,
): AsyncGenerator<SDKMessage> {
  if (stop.aborted) return;
  const kill = new AbortController();
  const messages = start(kill);
  let started = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const end = () => {
    if (!started) return kill.abort();
    messages.interrupt().catch(() => kill.abort());
    timer = setTimeout(() => kill.abort(), PATIENCE_MS);
  };
  stop.addEventListener("abort", end, { once: true });
  try {
    for await (const message of messages) {
      started = true;
      if (!stop.aborted) yield message;
    }
  } catch (e) {
    // Being stopped counts as a failure there.
    if (!stop.aborted) throw e;
  } finally {
    clearTimeout(timer);
    stop.removeEventListener("abort", end);
  }
}
