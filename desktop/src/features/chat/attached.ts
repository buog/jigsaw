import type { AttachedFile } from "@shared/attached";
import { call } from "@/lib/helper";

/** What is in the files on screen. What was just added is not saved with a chat yet, so it is only here. */
const known = new Map<string, Promise<AttachedFile>>();

export const keepAttached = (file: AttachedFile) => void known.set(file.id, Promise.resolve(file));

export function attachedFile(board: string, chat: string | null, id: string): Promise<AttachedFile> {
  const file = known.get(id) ?? call("attached", { board, chat: chat ?? "", id });
  known.set(id, file);
  file.catch(() => known.delete(id));
  return file;
}
