import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { isBoardId } from "../../shared/board-id";
import { isChatId, summaryOf, type Chat, type ChatSummary } from "../../shared/chat";
import { chatsDir } from "./paths";

const EXTENSION = ".json";
const chatFile = (board: string, id: string) => path.join(chatsDir(board), `${id}${EXTENSION}`);

/** A chat of the project that a board belongs to. */
export async function loadChat(board: string, id: string): Promise<Chat | null> {
  if (!isBoardId(board) || !isChatId(id)) return null;
  try {
    const chat = JSON.parse(await readFile(chatFile(board, id), "utf8")) as Chat;
    return chat.turns.length ? chat : null;
  } catch {
    return null;
  }
}

/** Written to one side first, so a crash never leaves half a chat. */
export async function saveChat(board: string, chat: Chat) {
  if (!isBoardId(board) || !isChatId(chat.id)) throw new Error("There is no such chat.");
  await mkdir(chatsDir(board), { recursive: true });
  const draft = `${chatFile(board, chat.id)}.tmp`;
  await writeFile(draft, JSON.stringify(chat, null, 1));
  await rename(draft, chatFile(board, chat.id));
}

/** Takes a chat off the open ones, until something is added to it. */
export async function closeChat(board: string, id: string) {
  const chat = await loadChat(board, id);
  if (!chat) throw new Error("This chat no longer exists.");
  await saveChat(board, { ...chat, closed: chat.at });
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

export const deleteChats = (board: string) => rm(chatsDir(board), { recursive: true, force: true });
