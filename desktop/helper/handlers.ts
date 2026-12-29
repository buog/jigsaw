import { rm } from "node:fs/promises";
import { isBoardId, isFolder, parseRepo, rootId } from "../shared/board-id";
import type { AskEvent, Command, Input, Output } from "../shared/protocol";
import { findAccount } from "./claude/account";
import { answerInChat } from "./claude/chat";
import { checkSetup, installClaude, signIn, stopSetup } from "./claude/setup";
import { drawAhead, forgetAhead, isDrawingAhead, leaveAlone, stopAhead } from "./drawing/ahead";
import {
  cancelJob,
  dismissFailure,
  drawingInside,
  forgetJobs,
  getJob,
  isBeingRead,
  startJob,
} from "./drawing/jobs";
import { changedCode, explain } from "./drawing/explain";
import { catchUp, newsOf, openChange } from "./drawing/news";
import {
  deleteBoards,
  drawnInside,
  listRepositories,
  loadBoard,
  outerBoards,
  tablesOf,
} from "./storage/boards";
import { loadKey, removeKey, saveKey } from "./storage/api-key";
import { deleteChats, listChats, loadChat } from "./storage/chats";
import { addFolder, codeRoot, forgetFolder } from "./storage/folders";
import { newRepoDir, repoDir, updateRepoDir } from "./storage/paths";
import { openInEditor } from "./storage/editor";
import { readInside, resolveInside } from "./storage/repository";
import { loadSettings, saveSettings } from "./storage/settings";
import { startHistory } from "./drawing/update";
import { isCommit } from "./storage/commits";
import { forgetExplained, forgetVersions } from "./storage/versions";

const MAX_QUESTION_CHARS = 4000;

type Context = { id: number; emit(event: AskEvent): void };
type Handlers = { [C in Command]: (input: Input<C>, context: Context) => Promise<Output<C>> };

/** Enough to tell keys apart. The key itself never goes to the window. */
const keyEnding = async () => (await loadKey())?.slice(-4) ?? null;

const answering = new Map<number, AbortController>();

export const handlers: Handlers = {
  list: () => listRepositories(),

  async open({ repo }) {
    const id = parseRepo(repo);
    if (!id) throw new Error("Enter a GitHub repository, such as vercel/swr or its link.");
    if (!(await loadBoard(id))) startJob(id);
    return id;
  },

  async openFolder({ path }) {
    const id = await addFolder(path);
    if (!(await loadBoard(id))) startJob(id);
    return id;
  },

  async remove({ board }) {
    if (!isBoardId(board)) throw new Error("There is no such project.");
    const id = rootId(board);
    if (isBeingRead(id))
      throw new Error("Claude is still drawing this project. Remove it once that is done.");
    forgetAhead(id);
    forgetJobs(id);
    await Promise.all([deleteBoards(id), deleteChats(id), forgetVersions(id), forgetExplained(id)]);
    // Only ever the copy this app downloaded, never a person's own folder.
    if (isFolder(id)) await forgetFolder(id);
    else
      for (const dir of [repoDir(id), newRepoDir(id), updateRepoDir(id)])
        await rm(dir, { recursive: true, force: true });
    return null;
  },

  async draw({ board, again }) {
    if (!isBoardId(board)) throw new Error("There is no such board.");
    const known = await loadBoard(board);
    // A table map is always up to date, and nothing for Claude to draw.
    if (again && !known?.map) startJob(board);
    else if (known) dismissFailure(board);
    // After a failure, show why and let the person decide whether to try again.
    else if (getJob(board)?.state !== "failed") startJob(board);
    return null;
  },

  async cancel({ board }) {
    leaveAlone(board);
    cancelJob(board);
    return null;
  },

  async ahead({ board, on }) {
    if (on) await drawAhead(board);
    else stopAhead();
    return null;
  },

  news: ({ board, follow }) => newsOf(board, follow),

  async explain({ board, sha }) {
    if (!isBoardId(board) || !isCommit(sha)) throw new Error("There is no such change.");
    return explain(board, sha);
  },

  async changedCode({ board, sha }) {
    if (!isBoardId(board) || !isCommit(sha)) throw new Error("There is no such change.");
    return changedCode(board, sha);
  },

  async openChange({ board, sha, pr, since }) {
    const commits = since === undefined ? [sha] : [sha, since];
    if (!isBoardId(board) || !commits.every(isCommit) || (pr !== undefined && !Number.isInteger(pr)))
      throw new Error("There is no such change.");
    await openChange(board, { sha, pr, since });
    return null;
  },

  async catchUp({ board }) {
    await catchUp(board);
    return null;
  },

  async startGit({ board }) {
    if (!isBoardId(board) || !isFolder(board)) throw new Error("There is no such folder.");
    await startHistory(rootId(board));
    return null;
  },

  async progress({ board }) {
    // The board is saved before its job ends, so look at the job first.
    const job = getJob(board);
    return { job, drawn: (await loadBoard(board)) !== null };
  },

  async status({ board }) {
    return {
      job: getJob(board),
      board: await loadBoard(board),
      outer: await outerBoards(board),
      drawnInside: await drawnInside(board),
      drawingInside: drawingInside(board),
      drawingAhead: isDrawingAhead(),
    };
  },

  async file({ board, path }) {
    const text = (await loadBoard(board)) && (await readInside(await codeRoot(board), path));
    if (!text) throw new Error("That file is not in this repository.");
    return text;
  },

  tables: ({ board, part }) => tablesOf(board, part),

  async edit({ board, path, line }) {
    const file = (await loadBoard(board)) && (await resolveInside(await codeRoot(board), path));
    if (!file) throw new Error("That file is not in this repository.");
    await openInEditor(file, line);
    return null;
  },

  chats: ({ board }) => listChats(board),

  async chat({ board, chat }) {
    const found = await loadChat(board, chat);
    if (!found) throw new Error("This chat no longer exists.");
    return found;
  },

  async ask({ board: boardId, chat: chatId, question, part }, { id, emit }) {
    const board = await loadBoard(boardId);
    if (!board) throw new Error("This board no longer exists.");
    const abort = new AbortController();
    answering.set(id, abort);
    try {
      return await answerInChat({
        boardId,
        board,
        chatId,
        question: question.slice(0, MAX_QUESTION_CHARS),
        part: board.parts.find((p) => p.id === part),
        abort,
        emit,
      });
    } finally {
      answering.delete(id);
    }
  },

  settings: () => loadSettings(),
  saveSettings: (change) => saveSettings(change),
  account: async () => findAccount(),
  setup: () => checkSetup(),
  async installClaude() {
    await installClaude();
    return null;
  },
  async signIn() {
    await signIn();
    return null;
  },
  apiKey: () => keyEnding(),
  async saveApiKey({ key }) {
    await (key === null ? removeKey() : saveKey(key));
    return keyEnding();
  },

  async stop({ request }) {
    answering.get(request)?.abort();
    return null;
  },
};

export function stopEverything() {
  stopSetup();
  for (const abort of answering.values()) abort.abort();
}
