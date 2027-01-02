import { readdir } from "node:fs/promises";
import path from "node:path";
import { isBoardId } from "../../shared/board-id";
import { isChatId, summaryOf, type Chat, type ChatSummary } from "../../shared/chat";
import { inTurn } from "./copies";
import { readJson, writeJson } from "./json-file";
import { chatsDir } from "./paths";
import { removeAll } from "./files";

const EXTENSION = ".json";
const chatFile = (board: string, id: string) => path.join(chatsDir(board), `${id}${EXTENSION}`);

/** A chat of the project that a board belongs to. */
export async function loadChat(board: string, id: string): Promise<Chat | null> {
  if (!isBoardId(board) || !isChatId(id)) return null;
  const chat = await readJson<Chat>(chatFile(board, id));
  return chat?.turns?.length ? chat : null;
}

export async function saveChat(board: string, chat: Chat) {
  if (!isBoardId(board) || !isChatId(chat.id)) throw new Error("There is no such chat.");
  await writeJson(chatFile(board, chat.id), chat);
}

/**
 * Changes a chat as it is by now. An answer is saved while it is written, and its changes can be undone or committed
 * meanwhile, so each waits for the other or one would be lost.
 */
export const updateChat = (board: string, id: string, change: (now: Chat | null) => Chat | null) =>
  inTurn(chatFile(board, id), async () => {
    const chat = change(await loadChat(board, id));
    if (chat) await saveChat(board, chat);
  });

/** Takes a chat off the open ones, until something is added to it. */
export async function closeChat(board: string, id: string) {
  await updateChat(board, id, (chat) => {
    if (!chat) throw new Error("This chat no longer exists.");
    return { ...chat, closed: chat.at };
  });
}

/** Every chat of a project, newest first. */
export async function listChats(board: string, asItIs = (chat: Chat) => chat): Promise<ChatSummary[]> {
  if (!isBoardId(board)) return [];
  const names = await readdir(chatsDir(board)).catch(() => [] as string[]);
  const ids = names.filter((n) => n.endsWith(EXTENSION)).map((n) => n.slice(0, -EXTENSION.length));
  const chats = await Promise.all(ids.map((id) => loadChat(board, id)));
  return chats
    .filter((chat) => chat !== null)
    .map((chat) => summaryOf(asItIs(chat)))
    .sort((a, b) => b.at.localeCompare(a.at));
}

export const deleteChats = (board: string) => removeAll(chatsDir(board));
