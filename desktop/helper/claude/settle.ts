import { rootId } from "../../shared/board-id";
import { withWork, workIn, type Chat, type CommitPlan, type Work } from "../../shared/chat";
import { errorMessage } from "../../shared/errors";
import type { Settled, WhichChange } from "../../shared/protocol";
import { loadChat, saveChat } from "../storage/chats";
import { commitChange, planCommit, push } from "../storage/commit-change";
import { Clash, copyOf, inTurn, keepCopy, takeBack } from "../storage/copies";
import { codeRoot } from "../storage/folders";
import { isMakingIn } from "./chat";

const GONE = "This change is no longer here.";

async function find({ board, chat: id, copy }: WhichChange) {
  const chat = await loadChat(board, id);
  const work = chat && workIn(chat, copy);
  if (!work) throw new Error(GONE);
  if (work === chat.work && isMakingIn(board, id)) throw new Error("This change is still being made.");
  return { chat, work, dir: await copyOf(rootId(board), work.copy ?? id) };
}

/** A change with its copy. It can be read while it is being made. */
export async function copyOfWork({ board, chat: id, copy }: WhichChange) {
  const chat = await loadChat(board, id);
  const work = chat && workIn(chat, copy);
  const dir = work && (await copyOf(rootId(board), work.copy ?? id));
  if (!dir) throw new Error(GONE);
  return { work, dir };
}

async function save(board: string, chat: Chat, work: Work) {
  await saveChat(board, { ...chat, ...withWork(chat, work), at: new Date().toISOString() });
  return work;
}

/** Puts a change into the person's folder, or leaves it out, or takes it out again. */
export async function settle({ keep, ...which }: WhichChange & { keep: boolean }): Promise<Settled> {
  const { chat, work, dir } = await find(which);
  if (work.state === "committed") throw new Error("This change is committed already.");
  // A plan that was turned down has no copy.
  if (!dir && (keep || work.state !== "planned")) throw new Error(GONE);
  try {
    if (dir && keep && work.state !== "kept") await keepCopy(await codeRoot(which.board), dir);
    if (dir && !keep && work.state === "kept") await takeBack(await codeRoot(which.board), dir);
  } catch (e) {
    if (e instanceof Clash) return { work, clash: e.files };
    throw e;
  }
  const now: Work = { ...work, state: keep ? "kept" : "undone", clash: undefined };
  return { work: await save(which.board, chat, now) };
}

export async function planOfCommit(which: WhichChange): Promise<CommitPlan> {
  const { work, dir } = await find(which);
  if (!dir || work.state !== "kept") throw new Error("This change is not in your folder.");
  return { ...(await planCommit(await codeRoot(which.board), dir)), message: work.title };
}

/** Commits a change by itself. That stands, even if it cannot be pushed then. */
export async function commitWork(asked: WhichChange & { message: string; push: boolean; whole: string[] }) {
  const root = await codeRoot(asked.board);
  return inTurn(root, async () => {
    const { chat, work, dir } = await find(asked);
    if (!dir || work.state !== "kept") throw new Error("This change is not in your folder.");
    const commit = (await commitChange(root, dir, asked.message, asked.whole)) ?? undefined;
    const done: Work = { ...work, state: "committed", commit };
    await save(asked.board, chat, done);
    if (!asked.push) return { work: done };
    try {
      await push(root, commit);
    } catch (e) {
      return { work: done, problem: errorMessage(e) };
    }
    return { work: await save(asked.board, chat, { ...done, pushed: true }) };
  });
}

export async function pushWork(which: WhichChange) {
  const { chat, work } = await find(which);
  if (work.state !== "committed") throw new Error("Commit this change first.");
  await push(await codeRoot(which.board), work.commit);
  return save(which.board, chat, { ...work, pushed: true });
}
