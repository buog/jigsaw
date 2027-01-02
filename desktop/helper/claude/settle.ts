import { isFolder, rootId } from "../../shared/board-id";
import { withWork, workIn, type Chat, type CommitPlan, type Work } from "../../shared/chat";
import { errorMessage } from "../../shared/errors";
import type { Input, Settled, WhichChange } from "../../shared/protocol";
import { loadChat, updateChat } from "../storage/chats";
import { commitChange, commitFiles, planCommit, planFolder, push } from "../storage/commit-change";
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
  await updateChat(board, chat.id, (now) => {
    const latest = now ?? chat;
    return { ...latest, ...withWork(latest, work), at: new Date().toISOString() };
  });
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

const NOT_A_FOLDER = "Only a project that is a folder on this computer can be committed.";

/** What could be committed of everything in the folder, whoever changed it. */
export async function planOfFolder({ board }: Input<"folderPlan">): Promise<CommitPlan> {
  if (!isFolder(board)) throw new Error(NOT_A_FOLDER);
  return { ...(await planFolder(await codeRoot(board))), message: "" };
}

/** Commits files with everything in them. That stands, even if it cannot be pushed then. */
export async function commitFolder({ board, chat: id, message, files, push: send }: Input<"commitFolder">) {
  if (!isFolder(board)) throw new Error(NOT_A_FOLDER);
  const root = await codeRoot(board);
  return inTurn(root, async () => {
    const commit = await commitFiles(root, files, message);
    const works = await committedWith(root, board, id);
    const mark = async (to: Partial<Work>) => {
      const done = works.map((work) => ({ ...work, ...to }));
      for (const work of done) {
        const chat = await loadChat(board, id);
        if (chat) await save(board, chat, work);
      }
      return done;
    };
    const done = await mark({ state: "committed", commit });
    if (!send) return { works: done };
    try {
      await push(root, commit);
    } catch (e) {
      return { works: done, problem: errorMessage(e) };
    }
    return { works: await mark({ state: "committed", commit, pushed: true }) };
  });
}

/** The changes of a chat that still counted as not committed, but have nothing left to commit. */
async function committedWith(root: string, board: string, id: string) {
  const chat = await loadChat(board, id);
  const kept = [chat?.work, ...(chat?.past ?? [])].filter((work) => work?.state === "kept") as Work[];
  const left = await Promise.all(
    kept.map(async (work) => {
      const dir = await copyOf(rootId(board), work.copy ?? id);
      return dir
        ? planCommit(root, dir).then(
            ({ files }) => files.length,
            () => 1,
          )
        : 1;
    }),
  );
  return kept.filter((_, i) => !left[i]);
}

export async function pushWork(which: WhichChange) {
  const { chat, work } = await find(which);
  if (work.state !== "committed") throw new Error("Commit this change first.");
  await push(await codeRoot(which.board), work.commit);
  return save(which.board, chat, { ...work, pushed: true });
}
