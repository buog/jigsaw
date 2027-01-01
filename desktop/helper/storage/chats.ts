import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { isBoardId } from "../../shared/board-id";
import { isChatId, summaryOf, type Chat, type ChatSummary } from "../../shared/chat";
import { inTurn } from "./copies";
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

let drafts = 0;
/** Written to one side first, so a crash never leaves half a chat. Two at the same time each have their own. */
export async function saveChat(board: string, chat: Chat) {
  if (!isBoardId(board) || !isChatId(chat.id)) throw new Error("There is no such chat.");
  await mkdir(chatsDir(board), { recursive: true });
  const draft = `${chatFile(board, chat.id)}.${drafts++}.tmp`;
  await writeFile(draft, JSON.stringify(chat, null, 1));
  await rename(draft, chatFile(board, chat.id));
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

export const deleteChats = (board: string) => rm(chatsDir(board), { recursive: true, force: true });
