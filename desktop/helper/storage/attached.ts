import path from "node:path";
import type { Attached, AttachedFile } from "../../shared/attached";
import { isBoardId } from "../../shared/board-id";
import { isChatId } from "../../shared/chat";
import { readJson, writeJson } from "./json-file";
import { chatsDir } from "./paths";

/** Beside the chat, not in it, so that listing chats stays quick. */
const fileOf = (board: string, chat: string, id: string) => path.join(chatsDir(board), chat, `${id}.json`);
const known = (board: string, chat: string, id: string) => isBoardId(board) && isChatId(chat) && isChatId(id);

export async function saveAttached(board: string, chat: string, files: AttachedFile[]) {
  if (!files.every(({ id }) => known(board, chat, id))) throw new Error("There is no such chat.");
  await Promise.all(files.map((file) => writeJson(fileOf(board, chat, file.id), file)));
}

/** One file that was sent in a chat, or null if it is gone. */
export async function loadAttached(board: string, chat: string, id: string): Promise<AttachedFile | null> {
  return known(board, chat, id) ? readJson(fileOf(board, chat, id)) : null;
}

export const loadAllAttached = async (board: string, chat: string, files: Attached[]) =>
  (await Promise.all(files.map(({ id }) => loadAttached(board, chat, id)))).filter((file) => file !== null);
