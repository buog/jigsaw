import { getSessionInfo } from "@anthropic-ai/claude-agent-sdk";
import type { Board, Part } from "../../shared/board";
import { isInside } from "../../shared/board-id";
import { subjectOf, type Chat, type Turn } from "../../shared/chat";
import { errorMessage } from "../../shared/errors";
import type { AskEvent } from "../../shared/protocol";
import { codeRoot } from "../storage/folders";
import { loadChat, saveChat } from "../storage/chats";
import { ask } from "./ask";

type Question = {
  boardId: string;
  board: Board;
  chatId: string;
  question: string;
  part?: Part;
  abort: AbortController;
  emit(event: AskEvent): void;
};

/** Answers a question in a chat, and keeps both. It is saved before the answer too, in case the app is closed. */
export async function answerInChat(asked: Question): Promise<Turn> {
  const { boardId, board, chatId, question, part, abort, emit } = asked;
  const known = await loadChat(boardId, chatId);
  const earlier = known?.turns ?? [];
  const turn: Turn = { question, about: subjectOf(boardId, board, part), answer: "", error: "Stopped" };
  const chat: Chat = {
    id: chatId,
    at: new Date().toISOString(),
    session: known?.session,
    turns: [...earlier, turn],
  };
  await saveChat(boardId, chat);

  let error: string | undefined;
  try {
    const root = await codeRoot(boardId);
    // Claude Code deletes its own records after a while. Ours are then read out to it instead.
    const session =
      chat.session && (await getSessionInfo(chat.session, { dir: root })) ? chat.session : undefined;
    const prompt = `${session ? "" : retell(earlier)}${introduce(boardId, board, part)}${question}`;
    for await (const event of ask({ root, board, question: prompt, session, abort })) {
      if (event.type === "session") chat.session = event.id;
      else if (event.type === "error") error = event.message;
      else emit(event);
      if (event.type === "text") turn.answer += event.text;
    }
  } catch (e) {
    error = errorMessage(e);
  }
  if (abort.signal.aborted) error = "Stopped";
  turn.error = error ?? (turn.answer ? undefined : "No answer came back. Try again.");
  await saveChat(boardId, chat);
  return turn;
}

function introduce(boardId: string, board: Board, part?: Part) {
  if (part) return `About the part "${part.name}" (id ${part.id}): `;
  return isInside(boardId) ? `About the inside of "${board.name}": ` : "";
}

/** The most of an earlier conversation to repeat, counted from its end. */
const MAX_RETOLD_CHARS = 20_000;

/** What was said before, for a Claude that was not there. */
export function retell(turns: Turn[]) {
  if (!turns.length) return "";
  const said = turns.map(
    ({ question, about, answer }) => `Person: ${about ? `(about ${about}) ` : ""}${question}\nYou: ${answer}`,
  );
  return `Our conversation so far:\n\n${said.join("\n\n").slice(-MAX_RETOLD_CHARS)}\n\nMy next question:\n\n`;
}
