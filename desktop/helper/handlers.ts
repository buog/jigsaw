import { rm } from "node:fs/promises";
import { attachedProblem } from "../shared/attached";
import { isBoardId, isFolder, isInside, isShared, parseRepo, rootId } from "../shared/board-id";
import { drawnParts } from "../shared/drawn-parts";
import type { AskEvent, Command, Input, Output } from "../shared/protocol";
import { findAccount } from "./claude/account";
import { answerInChat, asItIs, isMaking } from "./claude/chat";
import {
  commitFolder,
  commitWork,
  copyOfWork,
  planOfCommit,
  planOfFolder,
  pushWork,
  settle,
} from "./claude/settle";
import { checkSetup, installClaude, signIn, stopSetup } from "./claude/setup";
import { drawAhead, drawPartsOf, forgetAhead, isDrawingAhead, leaveAlone, stopAhead } from "./drawing/ahead";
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
import { flowPairOf } from "./drawing/flow-pair";
import { catchUp, goToBranch, newsOf, openChange } from "./drawing/news";
import {
  deleteBoards,
  drawnInside,
  isDamaged,
  listRepositories,
  loadBoard,
  outerBoards,
  tablesOf,
} from "./storage/boards";
import { branchesOf } from "./storage/branches";
import { loadKey, removeKey, saveKey } from "./storage/api-key";
import { loadAttached } from "./storage/attached";
import { drawnBoards } from "./storage/drawn-boards";
import { addShared, boardsToShare } from "./storage/shared-boards";
import { closeChat, deleteChats, listChats, loadChat } from "./storage/chats";
import { addFolder, codeRoot, forgetFolder } from "./storage/folders";
import { newRepoDir, repoDir, updateRepoDir } from "./storage/paths";
import { deleteCopies, patchOf } from "./storage/copies";
import { openInEditor, openPage, webPage } from "./storage/editor";
import { mayHoldSecrets } from "./storage/private-files";
import { readInside, resolveInside } from "./storage/repository";
import { listFiles } from "./storage/schemas";
import { loadSettings, saveSettings } from "./storage/settings";
import { startHistory } from "./drawing/update";
import { isCommit } from "./storage/commits";
import { forgetExplained, forgetVersions } from "./storage/versions";

const MAX_QUESTION_CHARS = 20_000;

type Context = { id: number; emit(event: AskEvent): void };
type Handlers = { [C in Command]: (input: Input<C>, context: Context) => Promise<Output<C>> };

/** Enough to tell keys apart. The key itself never goes to the window. */
const keyEnding = async () => (await loadKey())?.slice(-4) ?? null;

/** Draws a board. That of a project can be looked at right away, while its parts are drawn in the background. */
function drawNow(id: string) {
  const done = startJob(id);
  if (!isInside(id)) void done.then(() => drawPartsOf(id)).catch(() => {});
}

/** Also true for a damaged one, which is only drawn again when a person says so. */
const hasBoard = async (id: string) => !!(await loadBoard(id)) || (await isDamaged(id));

const answering = new Map<number, AbortController>();

export const handlers: Handlers = {
  list: () => listRepositories(),

  async open({ repo }) {
    const id = parseRepo(repo);
    if (!id) throw new Error("Enter a GitHub repository, such as vercel/swr or its link.");
    if (!(await hasBoard(id))) drawNow(id);
    return id;
  },

  async openFolder({ path }) {
    const id = await addFolder(path);
    if (!(await hasBoard(id))) drawNow(id);
    return id;
  },

  async share({ board }) {
    if (!isBoardId(board)) throw new Error("There is no such board.");
    return boardsToShare(board);
  },

  openShared: ({ shared }) => addShared(shared),

  async remove({ board }) {
    if (!isBoardId(board)) throw new Error("There is no such project.");
    const id = rootId(board);
    if (isBeingRead(id))
      throw new Error("Claude is still drawing this project. Remove it once that is done.");
    if (isMaking(id))
      throw new Error("Claude is still changing this project. Stop that first, then remove it.");
    // Added again, it is asked about again.
    const { runsChecks } = await loadSettings();
    if (runsChecks.includes(id)) await saveSettings({ runsChecks: runsChecks.filter((one) => one !== id) });
    forgetAhead(id);
    forgetJobs(id);
    await Promise.all([
      deleteBoards(id),
      deleteChats(id),
      deleteCopies(id),
      forgetVersions(id),
      forgetExplained(id),
    ]);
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
    if (again && !known?.map) drawNow(board);
    else if (known) dismissFailure(board);
    // After a failure, show why and let the person decide whether to try again.
    else if (getJob(board)?.state !== "failed" && !(await isDamaged(board))) drawNow(board);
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

  async flowPair({ board, sha }) {
    if (!isBoardId(board) || !isCommit(sha)) throw new Error("There is no such change.");
    return flowPairOf(board, sha);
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

  async branches({ board }) {
    if (!isBoardId(board) || !isFolder(board)) throw new Error("There is no such folder.");
    return branchesOf(await codeRoot(board));
  },

  async switchBranch({ board, branch }) {
    if (!isBoardId(board) || !isFolder(board)) throw new Error("There is no such folder.");
    if (isMaking(rootId(board)))
      throw new Error("Claude is still changing this project. Switch once that is done.");
    await goToBranch(board, branch);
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
    return { job, drawn: await hasBoard(board) };
  },

  async status({ board }) {
    const job = getJob(board);
    const found = await loadBoard(board);
    return {
      job,
      board: found,
      damaged: !found && (await isDamaged(board)),
      outer: await outerBoards(board),
      drawnInside: await drawnInside(board),
      drawingInside: drawingInside(board),
      drawingAhead: isDrawingAhead(),
    };
  },

  parts: async ({ board }) => drawnParts(await drawnBoards(rootId(board))),

  async files({ board }) {
    if (!(await loadBoard(board))) return [];
    return (await listFiles(await codeRoot(board))).filter((file) => !mayHoldSecrets(file));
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

  chats: ({ board }) => listChats(board, (chat) => asItIs(rootId(board), chat)),

  async chat({ board, chat }) {
    const found = await loadChat(board, chat);
    if (!found) throw new Error("This chat no longer exists.");
    return asItIs(rootId(board), found);
  },

  async closeChat({ board, chat }) {
    await closeChat(board, chat);
    return null;
  },

  async attached({ board, chat, id }) {
    const file = await loadAttached(board, chat, id);
    if (!file) throw new Error("This file is no longer here.");
    return file;
  },

  async openLink({ url }) {
    await openPage(webPage(url));
    return null;
  },

  workCode: async (which) => patchOf((await copyOfWork(which)).dir),
  settle,
  commitPlan: planOfCommit,
  commit: commitWork,
  folderPlan: planOfFolder,
  commitFolder,
  push: pushWork,

  async ask(
    { board: boardId, chat: chatId, question, files = [], part, group, whole, make, cut },
    { id, emit },
  ) {
    const board = await loadBoard(boardId);
    if (!board) throw new Error("This board no longer exists.");
    if (isShared(boardId)) throw new Error("This board came in a picture, so there is no code to ask about.");
    const problem = attachedProblem(files);
    if (problem) throw new Error(problem);
    const abort = new AbortController();
    answering.set(id, abort);
    try {
      return await answerInChat({
        boardId,
        board,
        chatId,
        question: question.slice(0, MAX_QUESTION_CHARS),
        files,
        part: board.parts.find((p) => p.id === part),
        group: board.groups.find((g) => g.id === group),
        whole,
        make,
        cut,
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
