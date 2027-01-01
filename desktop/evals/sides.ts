import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { Board } from "../shared/board";
import { newChatId, startsItself } from "../shared/chat";
import type { AskEvent } from "../shared/protocol";
import { cleanEnvironment } from "../helper/claude/access";
import { answerInChat } from "../helper/claude/chat";
import { findClaude } from "../helper/claude/session";
import { loadBoard, saveBoard } from "../helper/storage/boards";
import { loadChat } from "../helper/storage/chats";
import { addFolder } from "../helper/storage/folders";
import { loadSettings, saveSettings } from "../helper/storage/settings";
import { MAKE_IT } from "../src/features/chat/make-it";
import type { Case } from "./cases";
import { measure, type Measured } from "./transcript";

export type Reply = Measured & {
  ask: string;
  error?: string;
  /** Seconds until something was written, until the answer itself began, and until all was done. */
  firstText: number | null;
  answerAt: number | null;
  took: number;
  /** What Jigsaw showed besides text. */
  shown?: { steps?: string[]; plan?: string; offer?: string; next?: string };
};
export type Side = (one: Case, folder: string) => Promise<Reply[]>;

/** Times each piece of text, to tell later when the answer itself began. */
function stopwatch() {
  const start = Date.now();
  const pieces: { at: number; chars: number }[] = [];
  return {
    start,
    wrote: (text: string) => void (text.trim() && pieces.push({ at: Date.now(), chars: text.length })),
    result(answer: string) {
      const seconds = (at?: number) => (at === undefined ? null : (at - start) / 1000);
      let left = answer.length;
      let began: number | undefined;
      for (const { at, chars } of pieces.toReversed()) {
        if (left <= 0) break;
        began = at;
        left -= chars;
      }
      const took = (Date.now() - start) / 1000;
      return { firstText: seconds(pieces[0]?.at), answerAt: seconds(began), took };
    },
  };
}

/** Kept here, as several cases start at the same moment. */
const allowed: string[] = [];

/** The chat as the app runs it, with a change starting by itself as it does there. */
export function jigsaw(drawn: Board): Side {
  return async ({ asks }, folder) => {
    const boardId = await addFolder(folder);
    await saveBoard(boardId, drawn);
    // As someone who pressed Allow. What Claude Code may run is allowed below.
    allowed.push(boardId);
    await saveSettings({ runsChecks: allowed });
    const board = (await loadBoard(boardId))!;
    const chatId = newChatId();
    const replies: Reply[] = [];
    for (const ask of asks) {
      const watch = stopwatch();
      const emit = (event: AskEvent) => void (event.type === "text" && watch.wrote(event.text));
      const send = (question: string, make?: true) =>
        answerInChat({ boardId, board, chatId, question, make, abort: new AbortController(), emit });
      let turn = await send(ask);
      const { plan, offer, next } = turn;
      const errors = [turn.error];
      if (startsItself(plan, (await loadChat(boardId, chatId))?.work)) {
        turn = await send(MAKE_IT, true);
        errors.push(turn.error);
      }
      const chat = await loadChat(boardId, chatId);
      const sessions = [chat?.session, chat?.workSession].filter((id) => id !== undefined);
      const measured = await measure(sessions, watch.start);
      // What the person reads is what the app kept, which can be less than what Claude wrote.
      if (plan) measured.answer = [`**${plan.title}**\n${plan.what}`, turn.answer].join("\n\n");
      replies.push({
        ...measured,
        ...watch.result(plan ? turn.answer : measured.answer),
        ask,
        error: errors.find(Boolean),
        shown: {
          steps: turn.steps,
          plan: plan?.title,
          offer,
          next: next && `${next.question} (${next.replies.join(" / ")})`,
        },
      });
    }
    return replies;
  };
}

/** Commands a person would say yes to. Claude Code lets itself run those that only read. */
const ALLOWED = [
  ...["log", "show", "diff", "status", "blame"].map((command) => `Bash(git ${command}:*)`),
  ...["npm test", "npm run check", "npm run typecheck", "npm run lint", "npx vitest", "npx tsc"].map(
    (command) => `Bash(${command}:*)`,
  ),
];

/**
 * Claude Code as it is in a terminal, with the project's CLAUDE.md. The person's own settings, plugins and hooks are
 * left out, so that the result is the same on another Mac.
 */
export const claudeCode: Side = async ({ asks, change }, folder) => {
  const { answerWith } = await loadSettings();
  const replies: Reply[] = [];
  let session: string | undefined;
  for (const ask of asks) {
    const watch = stopwatch();
    const args = [
      ...["-p", ask, "--model", answerWith, "--effort", change ? "high" : "medium"],
      ...["--output-format", "stream-json", "--verbose", "--include-partial-messages"],
      ...["--setting-sources", "project", "--strict-mcp-config", "--permission-mode", "acceptEdits"],
      ...(session ? ["--resume", session] : []),
      ...["--allowedTools", ...ALLOWED],
    ];
    const child = spawn(findClaude(), args, {
      cwd: folder,
      env: cleanEnvironment(),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let errors = "";
    child.stderr.on("data", (text) => (errors = (errors + text).slice(-2000)));
    const ended = new Promise<number | null>((resolve) => child.on("close", resolve));
    let error: string | undefined;
    for await (const line of createInterface({ input: child.stdout })) {
      const message = JSON.parse(line);
      if (message.type === "system" && message.subtype === "init") session = message.session_id;
      if (message.type === "stream_event" && !message.parent_tool_use_id) {
        const { event } = message;
        if (event.type === "content_block_delta" && event.delta.type === "text_delta")
          watch.wrote(event.delta.text);
      }
      if (message.type === "result" && message.is_error) error = String(message.result ?? message.subtype);
    }
    if ((await ended) !== 0) error ??= errors || "Claude Code stopped.";
    if (!session) throw new Error(error ?? "Claude Code did not start.");
    const measured = await measure([session], watch.start);
    replies.push({ ...measured, ...watch.result(measured.answer), ask, error });
  }
  return replies;
};
