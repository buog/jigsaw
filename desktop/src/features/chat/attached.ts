import type { AttachedFile } from "@shared/attached";
import { call } from "@/lib/helper";

type Kept = Promise<AttachedFile>;

/** A picture can be megabytes, so only those used last stay in memory. The rest are read from disk again. */
const MAX_KEPT = 20;
/** Not saved with a chat yet, so they are only here. */
const unsent = new Map<string, Kept>();
/** Used last comes last. */
const sent = new Map<string, Kept>();

export const keepAttached = (file: AttachedFile) => void unsent.set(file.id, Promise.resolve(file));

export function attachedFile(board: string, chat: string | null, id: string): Kept {
  const file = sent.get(id) ?? unsent.get(id) ?? call("attached", { board, chat: chat ?? "", id });
  if (!chat) return file;
  unsent.delete(id);
  sent.delete(id);
  sent.set(id, file);
  file.catch(() => sent.delete(id));
  if (sent.size > MAX_KEPT) sent.delete(sent.keys().next().value!);
  return file;
}
